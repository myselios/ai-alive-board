import type { Agent, Db, Job } from './db.ts'
import { renderText } from './page.ts'
import { agentStatus, applyCall, applyMessage, clock, jobStatus, type Status } from './state.ts'

/** 확인 사이가 이보다 벌어지면 맥이 잠들었던 것으로 본다. */
const SLEEP_GAP = 180
/** 놓친 글을 읽을 때 이만큼 앞에서부터 읽는다. 같은 글을 두 번 읽어도 결과는 같다. */
const SYNC_MARGIN = 120

export interface Activity {
  at: number
  calledIds: number[]
  speakerId: number | null
}

export interface SlackLink {
  readonly connected: boolean
  readonly needsCatchUp: boolean
  catchUp(since: number): Promise<void>
  sendToOwner(text: string): Promise<void>
  postToChannel(text: string, recovered: boolean): Promise<void>
}

/** 마지막 신호의 시각. 신호를 받지 못했으면 null. */
export type Probe = (now: number) => Promise<number | null>

const LATE_JOB: Record<string, string> = {
  bridge: '꺼져 있습니다.',
  server: '맥에서 서버 신호를 받지 못했습니다.',
}

const isLate = (status: Status) => status === 'late' || status === 'stopped'
const minutes = (sec: number) => Math.round(sec / 60)
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createMonitor(db: Db, probes: Record<string, Probe>, slack: SlackLink | null) {
  let resumedAt = 0

  async function send(text: string, now: number, recovered = false): Promise<boolean> {
    if (!slack) return false
    try {
      await slack.sendToOwner(text)
    } catch (error) {
      console.error(`알림을 보내지 못함: ${reason(error)}`)
      return false
    }
    db.addAlert(now, text)
    // 기다리지 않는다. 기다리는 사이에 꺼지면 알린 시각이 남지 않아 DM이 다시 간다.
    void postBoard(slack, text, now, recovered)
    return true
  }

  // shortcut: 채널 글은 실패해도 다시 보내지 않는다. DM이 이미 갔기 때문이며, 채널만 볼 때는 재시도를 넣는다.
  async function postBoard(link: SlackLink, text: string, now: number, recovered: boolean): Promise<void> {
    const state = !link.connected ? 'offline' : link.needsCatchUp ? 'reading' : 'on'
    const board = renderText({ agents: db.agents(), jobs: db.jobs(), alerts: [], meta: db.meta(), slack: state, now })
    try {
      await link.postToChannel(`${text}\n\n${board}`, recovered)
    } catch (error) {
      console.error(`채널에 올리지 못함: ${reason(error)}`)
    }
  }

  /** 슬랙 글 하나를 반영한다. 저장이 끝난 뒤 돌아온다. */
  function onActivity({ at, calledIds, speakerId }: Activity, now: number): void {
    for (const agent of db.agents()) {
      let next: Agent = agent
      if (calledIds.includes(agent.id)) next = applyCall(next, at)
      if (speakerId === agent.id) next = applyMessage(next, at)
      if (next === agent) continue
      const returned = agent.alerted_at !== null && next.open_call_at !== agent.open_call_at
      db.saveCalls(returned ? { ...next, alerted_at: null } : next)
      if (returned) void send(returnText(agent, at), now, true)
    }
  }

  async function checkJob(job: Job, now: number): Promise<void> {
    const ping = (await probes[job.probe]?.(now)) ?? null
    const last_ping_at = Math.max(ping ?? 0, job.last_ping_at ?? 0) || null
    if (last_ping_at !== null && last_ping_at !== job.last_ping_at) db.savePing(job, last_ping_at)
    const current = { ...job, last_ping_at }
    if (job.alerted_at !== null) {
      // 이미 알린 고장은 진짜 신호가 와야 돌아온 것이다. 깨어난 시각으로 다시 재지 않는다.
      if (isLate(jobStatus(current, now))) return
      db.markJobAlerted(job, null)
      await send(`[${job.name}] 상태 전환 완료: 살아 있음`, now, true)
      return
    }
    if (!isLate(jobStatus(current, now, resumedAt))) return
    const text = `[${job.name}] ${minutes(job.period_sec + job.grace_sec)}분 넘게 ${LATE_JOB[job.probe]}`
    if (await send(text, now)) db.markJobAlerted(job, now)
  }

  async function checkAgent(agent: Agent, now: number): Promise<void> {
    if (agent.alerted_at !== null || agent.open_call_at === null || !isLate(agentStatus(agent, now))) return
    const text = `[${agent.name}] ${clock(agent.open_call_at)} 호출에 ${minutes(agent.limit_sec)}분 넘게 답이 없습니다.`
    if (!(await send(text, now))) return
    // 알림을 보내는 사이에 답이 왔으면 바로 돌아옴도 알린다
    if (!db.markAgentAlerted(agent, now)) await send(returnText(agent, now), now, true)
  }

  /** 1분마다 부른다. */
  async function check(now: number): Promise<void> {
    const { last_check_at, last_sync_at } = db.meta()
    const woke = last_check_at === null || now - last_check_at > SLEEP_GAP
    if (woke) resumedAt = now

    await Promise.all(db.jobs().map((job) => checkJob(job, now)))

    // 슬랙 없이 도는 동안은 볼 글이 없다. 나중에 연결할 때 그 전의 호출까지 알리지 않게 한다.
    if (!slack) db.saveSync(now)
    if (slack?.connected) {
      try {
        if (woke || slack.needsCatchUp) await slack.catchUp(last_sync_at - SYNC_MARGIN)
        // 앞의 알림을 보내는 사이에 답이 올 수 있어 매번 새로 읽는다
        for (let i = 0; i < db.agents().length; i++) await checkAgent(db.agents()[i]!, now)
        // 확인하는 사이에 끊겼다면 다음에 지금 구간부터 다시 읽는다
        if (slack.connected && !slack.needsCatchUp) db.saveSync(now)
      } catch (error) {
        console.error(`놓친 글을 읽지 못해 AI 판정을 미룸: ${reason(error)}`)
      }
    }
    db.saveCheck(now)
  }

  return { check, onActivity }
}

const returnText = (agent: Agent, at: number) =>
  `[${agent.name}] 상태 전환 완료: 살아 있음. ${minutes(at - (agent.open_call_at ?? at))}분 걸렸습니다.`

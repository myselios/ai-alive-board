// 상태 판정. 시각은 모두 Unix 초이며 인자로 받는다. 규칙은 PROJECT.md 3번에 있다.

export type Status = 'alive' | 'late' | 'stopped' | 'new'

export interface AgentCalls {
  last_message_at: number | null
  last_call_at: number | null
  open_call_at: number | null
}

export interface AgentRule {
  limit_sec: number
  quiet_night: number
}

export interface JobTiming {
  period_sec: number
  grace_sec: number
  created_at: number
  last_ping_at: number | null
}

const HOUR = 3600
const DAY = 24 * HOUR
const KST = 9 * HOUR
const NIGHT_START = 23 * HOUR
const NIGHT_LENGTH = 8 * HOUR

/** 한국 시간 "14:32". */
export const clock = (at: number): string => new Date((at + KST) * 1000).toISOString().slice(11, 16)

/** 두 시각 사이에서 한국 시간 23시~7시를 뺀 초. */
function daytimeBetween(from: number, to: number): number {
  let night = 0
  const firstDay = Math.floor((from + KST) / DAY) - 1
  for (let day = firstDay; day * DAY - KST < to; day++) {
    const start = day * DAY - KST + NIGHT_START
    night += Math.max(0, Math.min(to, start + NIGHT_LENGTH) - Math.max(from, start))
  }
  return to - from - night
}

export function agentStatus(agent: AgentCalls & AgentRule, now: number): Status {
  if (agent.open_call_at === null) return 'alive'
  const waited = agent.quiet_night ? daytimeBetween(agent.open_call_at, now) : now - agent.open_call_at
  if (waited <= agent.limit_sec) return 'alive'
  return waited <= agent.limit_sec * 2 ? 'late' : 'stopped'
}

/** resumedAt: 맥이 깨어났거나 프로그램이 켜진 시각. 잠든 동안의 침묵을 고장으로 보지 않으려고 이때부터 다시 잰다. */
export function jobStatus(job: JobTiming, now: number, resumedAt = 0): Status {
  const silent = now - Math.max(job.last_ping_at ?? job.created_at, resumedAt)
  if (silent <= job.period_sec + job.grace_sec) return job.last_ping_at === null ? 'new' : 'alive'
  return silent <= job.period_sec * 2 + job.grace_sec ? 'late' : 'stopped'
}

/** 주인님이 AI를 부름. 같은 글을 두 번 받거나 순서가 바뀌어도 결과가 같다. */
export function applyCall<T extends AgentCalls>(agent: T, at: number): T {
  const last_call_at = Math.max(agent.last_call_at ?? at, at)
  const answered = agent.last_message_at !== null && agent.last_message_at >= at
  const open_call_at = answered ? agent.open_call_at : Math.min(agent.open_call_at ?? at, at)
  return { ...agent, last_call_at, open_call_at }
}

/** AI가 채널에 글을 씀. 그 전의 호출은 모두 답한 것으로 본다. */
export function applyMessage<T extends AgentCalls>(agent: T, at: number): T {
  const last_message_at = Math.max(agent.last_message_at ?? at, at)
  if (agent.open_call_at === null || at < agent.open_call_at) return { ...agent, last_message_at }
  const later = agent.last_call_at !== null && agent.last_call_at > last_message_at
  return { ...agent, last_message_at, open_call_at: later ? agent.last_call_at : null }
}

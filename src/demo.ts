// 데모. 실제 판정 코드에 가짜 시간과 가짜 글을 넣는다. 메모리에만 있고 슬랙에는 아무것도 보내지 않는다.
import { openDb } from './db.ts'
import { createMonitor, type Probe } from './monitor.ts'
import { renderBoard } from './page.ts'

/** 2027-01-04 09:00 한국 시간. */
const START = Date.UTC(2027, 0, 4) / 1000
const SKIPS = ['1', '5', '30']
const AGENTS: [name: string, limitMin: number][] = [
  ['글쓰기 AI', 10],
  ['검색 AI', 15],
  ['코딩 AI', 20],
]

export type Demo = Awaited<ReturnType<typeof createDemo>>

export async function createDemo() {
  let state = await begin()

  /** 화면의 버튼 하나를 처리한다. 모르는 값은 무시한다. */
  async function act(action: string | null, id: string | null): Promise<void> {
    const { db, down, monitor } = state
    if (action === 'reset') {
      state = await begin()
      return
    }
    if (action === 'skip' && SKIPS.includes(id ?? '')) {
      for (let i = 0; i < Number(id); i++) await monitor.check((state.now += 60))
      return
    }
    if (action === 'down' && db.jobs().some((job) => job.probe === id)) down.add(id!)
    if (action === 'up') down.delete(id!)
    const agent = db.agents().find((one) => String(one.id) === id)
    // 부르기와 답장이 같은 시각이면 답이 먼저 온 것으로 보므로 1초씩 흐르게 한다
    const at = ++state.now
    if (agent && action === 'call') monitor.onActivity({ at, calledIds: [agent.id], speakerId: null }, at)
    if (agent && action === 'reply') monitor.onActivity({ at, calledIds: [], speakerId: agent.id }, at)
  }

  function render(): string {
    const { db, down, now } = state
    const { agents, jobs, alerts, meta } = db
    return renderBoard({ agents: agents(), jobs: jobs(), alerts: alerts(), meta: meta(), slack: 'on', now, demoDown: down })
  }

  return { act, render }
}

async function begin() {
  const db = openDb(':memory:')
  const add = db.sql.prepare('INSERT INTO agents (name, slack_user_id, limit_sec) VALUES (?, ?, ?)')
  for (const [name, limitMin] of AGENTS) add.run(name, `demo-${name}`, limitMin * 60)
  db.sql.prepare('UPDATE jobs SET created_at = ?').run(START)

  const down = new Set<string>()
  const probe = (name: string): Probe => async (now) => (down.has(name) ? null : now)
  const slack = { connected: true, needsCatchUp: false, catchUp: async () => {}, sendToOwner: async () => {}, postToChannel: async () => {} }
  const monitor = createMonitor(db, { bridge: probe('bridge'), server: probe('server') }, slack)
  await monitor.check(START)
  return { db, down, monitor, now: START }
}

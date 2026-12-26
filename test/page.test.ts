import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Agent, Job } from '../src/db.ts'
import { type Board, renderBoard } from '../src/page.ts'

/** 2027-01-04 14:32 한국 시간. */
const NOW = Date.UTC(2027, 0, 4, 5, 32) / 1000
const MIN = 60

const agent = (more: Partial<Agent> = {}): Agent => ({
  id: 1,
  name: '든든이',
  slack_user_id: 'U0SECRET',
  slack_bot_id: null,
  limit_sec: 20 * MIN,
  quiet_night: 0,
  last_message_at: null,
  last_call_at: null,
  open_call_at: null,
  alerted_at: null,
  ...more,
})
const job = (more: Partial<Job> = {}): Job => ({
  id: 1,
  name: '리눅스 서버',
  probe: 'server',
  period_sec: 5 * MIN,
  grace_sec: 10 * MIN,
  created_at: 0,
  last_ping_at: NOW - MIN,
  alerted_at: null,
  ...more,
})
const render = (more: Partial<Board> = {}) =>
  renderBoard({
    agents: [agent()],
    jobs: [job()],
    alerts: [],
    meta: { last_check_at: NOW, last_sync_at: NOW },
    slack: 'on',
    now: NOW,
    ...more,
  })
const headline = (html: string) => html.match(/<h1>(.*?)<\/h1>/)?.[1]
const labels = (html: string) => [...html.matchAll(/<\/svg>([^<]+)<\/span>/g)].map((match) => match[1])

test('화면: 문제가 없으면 없다고 하고 마지막 확인 시각을 보여준다', () => {
  const html = render()

  assert.equal(headline(html), '발견된 문제가 없습니다')
  assert.match(html, /마지막 확인 14:32/)
  assert.deepEqual(labels(html), ['살아 있음', '살아 있음'])
})

test('화면: 한 곳이 늦으면 이름과 지난 시간을, 여러 곳이면 개수를 크게 보여준다', () => {
  const late = agent({ open_call_at: NOW - 22 * MIN })

  const one = render({ agents: [late] })
  const two = render({ agents: [late], jobs: [job({ last_ping_at: NOW - 65 * MIN })] })

  assert.equal(headline(one), '든든이, 22분째 답이 없습니다')
  assert.match(one, /14:10에 부름, 22분째\. 답장 기한 20분/)
  assert.equal(headline(two), '2곳에서 응답이 없습니다')
  assert.deepEqual(labels(two), ['늦음', '멈춤'])
})

test('화면: 마지막 확인이 3분을 넘으면 감시가 멈췄을 수 있다고 먼저 알린다', () => {
  const at = (sec: number) => headline(render({ meta: { last_check_at: NOW - sec, last_sync_at: NOW } }))

  assert.equal(at(180), '발견된 문제가 없습니다')
  assert.equal(at(181), '감시가 멈췄을 수 있습니다')
})

test('화면: 슬랙을 보지 못하면 AI를 살아 있다고 하지 않는다', () => {
  for (const slack of ['none', 'offline', 'reading'] as const) {
    const html = render({ slack })

    assert.deepEqual(labels(html), ['알 수 없음', '살아 있음'])
    assert.equal(headline(html), '자동화에는 문제가 없습니다')
  }
})

test('화면: 오늘이 아닌 시각에는 날짜를 붙인다', () => {
  assert.match(render({ jobs: [job({ last_ping_at: NOW - 24 * 60 * MIN })] }), /마지막 신호 1월 3일 14:32/)
})

test('화면: 이름과 알림을 이스케이프하고 슬랙 ID는 내보내지 않는다', () => {
  const bad = '<script>x</script>'

  const html = render({ agents: [agent({ name: bad })], jobs: [job({ name: bad })], alerts: [{ created_at: NOW, text: bad }] })

  assert.equal(html.includes('<script'), false)
  assert.equal(html.match(/&lt;script&gt;x/g)?.length, 3)
  assert.equal(html.includes('U0SECRET'), false)
})

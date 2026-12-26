import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openDb } from '../src/db.ts'
import { createMonitor, type SlackLink } from '../src/monitor.ts'

const MIN = 60
const DAY_START = Date.parse('2026-12-26T14:00:00+09:00') / 1000

/** 든든이(기한 20분) 하나와 자동화 둘. 신호는 signals를 바꿔 끊는다. */
function setup() {
  const db = openDb(':memory:')
  db.sql.exec(`
    INSERT INTO agents (id, name, slack_user_id, limit_sec) VALUES (1, '든든이', 'U1', 1200);
    UPDATE jobs SET created_at = ${DAY_START};
    UPDATE meta SET last_sync_at = ${DAY_START};
  `)
  const sent: string[] = []
  const posted: { text: string; recovered: boolean }[] = []
  const signals = { bridge: true, server: true }
  const slack = {
    connected: true as boolean,
    needsCatchUp: false as boolean,
    catchUp: async (_since: number) => {},
    sendToOwner: async (text: string) => void sent.push(text),
    postToChannel: async (text: string, recovered: boolean) => void posted.push({ text, recovered }),
  } satisfies SlackLink
  const probes = {
    bridge: async (now: number) => (signals.bridge ? now : null),
    server: async (now: number) => (signals.server ? now : null),
  }
  const monitor = createMonitor(db, probes, slack)
  let now = DAY_START
  const run = async (min: number) => {
    for (let i = 0; i < min; i++) await monitor.check((now += MIN))
  }
  const call = () => monitor.onActivity({ at: now, calledIds: [1], speakerId: null }, now)
  const answer = () => monitor.onActivity({ at: now, calledIds: [], speakerId: 1 }, now)
  return { db, sent, posted, signals, slack, monitor, run, call, answer, sleep: (min: number) => (now += min * MIN), now: () => now }
}

test('AI가 늦으면 1번, 돌아오면 1번만 알린다', async () => {
  const t = setup()
  await t.run(1)
  t.call()

  await t.run(60)
  t.answer()
  await t.run(5)

  assert.deepEqual(t.sent, ['[든든이] 14:01 호출에 20분 넘게 답이 없습니다.', '[든든이] 상태 전환 완료: 살아 있음. 60분 걸렸습니다.'])
})

test('늦음과 돌아옴을 그때의 전체 상태와 함께 채널에도 올린다', async () => {
  const t = setup()
  await t.run(1)
  t.call()
  await t.run(30)
  t.answer()
  await t.run(1)

  assert.deepEqual(t.posted.map(({ recovered }) => recovered), [false, true])
  assert.match(t.posted[0]!.text, /답이 없습니다[^]*🟠 든든이: 늦음[^]*🟢 리눅스 서버: 살아 있음/)
  assert.match(t.posted[1]!.text, /상태 전환 완료[^]*🟢 든든이: 살아 있음/)
})

test('채널에 올리지 못해도 DM은 1번만 보낸다', async () => {
  const t = setup()
  t.slack.postToChannel = async () => {
    throw new Error('not_in_channel')
  }
  t.call()
  await t.run(40)

  assert.equal(t.sent.length, 1)
})

test('기한 안에 답하면 알리지 않는다', async () => {
  const t = setup()
  t.call()
  await t.run(19)
  t.answer()
  await t.run(60)

  assert.deepEqual(t.sent, [])
})

test('돌아온 뒤 다시 늦으면 다시 알린다', async () => {
  const t = setup()
  t.call()
  await t.run(30)
  t.answer()
  await t.run(1)
  t.call()
  await t.run(30)

  assert.equal(t.sent.filter((text) => text.includes('답이 없습니다')).length, 2)
})

test('자동화가 끊기면 1번, 신호가 다시 오면 1번만 알린다', async () => {
  const t = setup()
  await t.run(1)
  t.signals.bridge = false
  await t.run(30)
  t.signals.bridge = true
  await t.run(5)

  assert.deepEqual(t.sent, ['[클로드 연결] 3분 넘게 꺼져 있습니다.', '[클로드 연결] 상태 전환 완료: 살아 있음'])
})

test('서버 신호가 끊기면 15분을 넘긴 첫 확인에 알린다', async () => {
  const t = setup()
  await t.run(1)
  t.signals.server = false
  await t.run(15)
  assert.deepEqual(t.sent, [])

  await t.run(1)
  assert.deepEqual(t.sent, ['[리눅스 서버] 15분 넘게 맥에서 서버 신호를 받지 못했습니다.'])
})

test('맥이 깨어나면 놓친 글을 먼저 읽어, 자는 동안 답한 AI를 늦었다고 하지 않는다', async () => {
  const t = setup()
  await t.run(1)
  t.call()
  const calledAt = t.now()
  const since: number[] = []
  t.slack.catchUp = async (from) => {
    since.push(from)
    t.monitor.onActivity({ at: calledAt + 3 * MIN, calledIds: [], speakerId: 1 }, t.now())
  }
  await t.run(1)
  since.length = 0
  t.sleep(480)
  await t.run(1)

  assert.deepEqual(t.sent, [])
  assert.equal(since[0], calledAt + MIN - 120)
})

test('깨어난 직후에는 자동화의 신호가 없어도 바로 알리지 않고 기한을 다시 잰다', async () => {
  const t = setup()
  await t.run(1)
  t.signals.server = false
  t.sleep(480)
  await t.run(15)
  assert.deepEqual(t.sent, [])

  await t.run(2)
  assert.equal(t.sent.length, 1)
})

test('이미 알린 고장은 맥이 자고 일어나도 돌아왔다고 하지 않는다', async () => {
  const t = setup()
  await t.run(1)
  t.signals.server = false
  await t.run(20)
  t.sleep(480)
  await t.run(20)

  assert.equal(t.sent.length, 1)
})

test('놓친 글을 읽지 못하면 AI 판정을 미루고, 읽은 구간도 넘기지 않는다', async () => {
  const t = setup()
  await t.run(1)
  t.call()
  const synced = t.db.meta().last_sync_at
  t.slack.needsCatchUp = true
  t.slack.catchUp = async () => {
    throw new Error('연결 실패')
  }
  await t.run(60)

  assert.deepEqual(t.sent, [])
  assert.equal(t.db.meta().last_sync_at, synced)
})

test('슬랙이 끊겨 있으면 AI를 판정하지 않는다', async () => {
  const t = setup()
  t.call()
  t.slack.connected = false
  await t.run(60)

  assert.deepEqual(t.sent, [])
})

test('알림 전송이 실패하면 다음 1분에 다시 보낸다', async () => {
  const t = setup()
  t.call()
  const deliver = t.slack.sendToOwner
  t.slack.sendToOwner = async () => {
    throw new Error('전송 실패')
  }
  await t.run(25)
  assert.equal(t.db.alerts().length, 0)

  t.slack.sendToOwner = deliver
  await t.run(3)
  assert.equal(t.sent.length, 1)
})

test('늦음 알림을 보내는 사이에 답이 오면 돌아옴도 알리고, 다음 지연을 놓치지 않는다', async () => {
  const t = setup()
  t.call()
  const deliver = t.slack.sendToOwner
  t.slack.sendToOwner = async (text) => {
    if (text.includes('답이 없습니다')) t.answer()
    await deliver(text)
  }
  await t.run(25)

  assert.equal(t.sent.length, 2)
  assert.equal(t.db.agents()[0]?.alerted_at, null)
})

test('슬랙 없이 돌다가 연결하면 연결 전의 글은 읽지 않는다', async () => {
  const t = setup()
  await createMonitor(t.db, {}, null).check(DAY_START + 60 * MIN)
  const since: number[] = []
  t.slack.catchUp = async (from) => void since.push(from)

  await t.monitor.check(DAY_START + 70 * MIN)

  assert.deepEqual(since, [DAY_START + 58 * MIN])
})

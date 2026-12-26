import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { setImmediate as tick } from 'node:timers/promises'
import { SocketModeClient } from '@slack/socket-mode'
import { type Activity, createSlack, interpret, type SlackMessage } from '../src/slack.ts'

const OWNER = 'U0OWNER'
const CHANNEL = 'C0MAIN'
const agents = [
  { id: 1, slack_user_id: 'U0AAA', slack_bot_id: 'B0AAA' },
  { id: 2, slack_user_id: 'U0BBB', slack_bot_id: null },
]
const config = { ownerId: OWNER, channelId: CHANNEL, agents }
const NOW = Math.floor(Date.now() / 1000)
const DAY = 24 * 3600

const read = (event: Partial<SlackMessage>) => interpret({ ts: '1000.000100', channel: CHANNEL, ...event }, config)
const calledBy = (event: Partial<SlackMessage>) => read({ user: OWNER, ...event })?.calledIds ?? []

test('해석: 주인님이 두 형태로 부른 AI를 모두 찾고 시각은 ts를 쓴다', () => {
  const activity = read({ user: OWNER, text: '<@U0AAA> <@U0BBB|든든이> <@U0AAA> 확인해 줘' })

  assert.deepEqual(activity, { at: 1000.0001, calledIds: [1, 2], speakerId: null })
})

test('해석: 제외 문구가 있거나 @가 없거나 @channel이면 호출이 아니다', () => {
  assert.deepEqual(calledBy({ text: '<@U0AAA> 답하지 마' }), [])
  assert.deepEqual(calledBy({ text: '<@U0AAA> 잠깐 기다려 줘' }), [])
  assert.deepEqual(calledBy({ text: '든든이 확인해 줘' }), [])
  assert.deepEqual(calledBy({ text: '<!channel> <!here>' }), [])
})

test('해석: 주인님이 아닌 사람과 주인님 이름의 봇 글은 호출이 아니다', () => {
  assert.equal(read({ user: 'U0OTHER', text: '<@U0AAA>' }), null)
  assert.equal(read({ user: OWNER, bot_id: 'B0ZZZ', text: '<@U0AAA>' }), null)
  assert.equal(read({ user: OWNER, subtype: 'bot_message', text: '<@U0AAA>' }), null)
})

test('해석: AI의 글은 user나 bot_id로 알아보고, 그 안의 @는 호출로 세지 않는다', () => {
  const speaking = { at: 1000.0001, calledIds: [], speakerId: 1 }

  assert.deepEqual(read({ user: 'U0AAA', text: '<@U0BBB> 부탁해' }), speaking)
  assert.deepEqual(read({ subtype: 'bot_message', bot_id: 'B0AAA' }), speaking)
  assert.equal(read({ subtype: 'bot_message', bot_id: 'B0ZZZ' }), null)
  assert.equal(read({ subtype: 'bot_message' }), null)
})

test('해석: 채널에도 보낸 답글과 파일 글은 세고, 수정·삭제·입장과 다른 채널은 무시한다', () => {
  const text = '<@U0AAA>'

  assert.deepEqual(calledBy({ text, subtype: 'thread_broadcast' }), [1])
  assert.deepEqual(calledBy({ text, subtype: 'file_share' }), [1])
  for (const subtype of ['message_changed', 'message_deleted', 'channel_join', 'tombstone']) {
    assert.equal(read({ user: 'U0AAA', text, subtype }), null)
  }
  assert.equal(read({ user: OWNER, text, channel: 'C0OTHER' }), null)
})

/** 접속은 가짜로 바꾸고, 슬랙 API는 fetch를 바꿔 공식 클라이언트의 페이지 넘기기까지 그대로 쓴다. */
function setup(t: TestContext, onActivity?: (activity: Activity) => void) {
  const seen: Activity[] = []
  const requests: { method: string; args: Record<string, string> }[] = []
  const api = { respond: (_method: string, _args: Record<string, string>): object => ({ messages: [] }) }
  let socket!: SocketModeClient
  const start = t.mock.method(SocketModeClient.prototype, 'start', async function (this: SocketModeClient) {
    socket = this
    this.emit('connected')
    return { ok: true }
  })
  t.mock.method(SocketModeClient.prototype, 'disconnect', async function (this: SocketModeClient) {
    this.emit('disconnected')
  })
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const method = String(url).split('/').at(-1)!
    const args = Object.fromEntries(new URLSearchParams(String(init.body)))
    requests.push({ method, args })
    return Response.json({ ok: true, ...api.respond(method, args) })
  })
  const log = t.mock.method(console, 'error', () => {})
  const slack = createSlack({
    appToken: 'xapp-test',
    botToken: 'xoxb-test',
    ownerId: OWNER,
    channelId: CHANNEL,
    agents: () => agents,
    onActivity: onActivity ?? ((activity) => void seen.push(activity)),
  })
  return { slack, seen, requests, api, start, log, emit: (name: string, data?: unknown) => socket.emit(name, data) }
}

const call = { ts: '1000.000100', channel: CHANNEL, user: OWNER, text: '<@U0AAA> 비밀 본문' }

test('글 받기: 저장을 끝낸 뒤에 응답한다', async (t) => {
  const order: string[] = []
  const { slack, emit } = setup(t, () => void order.push('저장'))
  slack.start()

  emit('message', { event: call, ack: async () => void order.push('응답') })
  await tick()

  assert.deepEqual(order, ['저장', '응답'])
})

test('글 받기: 볼 필요 없는 글도 응답은 한다', async (t) => {
  const { slack, seen, emit } = setup(t)
  const ack = t.mock.fn(async () => {})
  slack.start()

  emit('message', { event: { ...call, text: '안녕' }, ack })
  await tick()

  assert.equal(ack.mock.callCount(), 1)
  assert.deepEqual(seen, [])
})

test('글 받기: 저장에 실패하면 응답하지 않고 본문 없이 로그만 남긴다', async (t) => {
  const { slack, emit, log } = setup(t, () => {
    throw new Error('DB 잠김')
  })
  const ack = t.mock.fn(async () => {})
  slack.start()

  emit('message', { event: call, ack })
  await tick()

  assert.equal(ack.mock.callCount(), 0)
  assert.equal(log.mock.callCount(), 1)
  assert.equal(log.mock.calls[0]!.arguments.join(' '), '슬랙 글 처리 실패 (ts 1000.000100): DB 잠김')
})

test('글 받기: 응답 전송이 실패해도 죽지 않는다', async (t) => {
  const { slack, seen, emit, log } = setup(t)
  slack.start()

  emit('message', { event: call, ack: () => Promise.reject(new Error('끊김')) })
  await tick()

  assert.equal(seen.length, 1)
  assert.equal(log.mock.callCount(), 1)
})

test('접속: 첫 접속이 실패하면 10초 뒤 다시 붙는다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { slack, start } = setup(t)
  start.mock.mockImplementationOnce(async () => {
    throw new Error('네트워크 없음')
  })
  slack.start()
  await tick()
  assert.equal(slack.connected, false)

  t.mock.timers.tick(10_000)

  assert.equal(start.mock.callCount(), 2)
  assert.equal(slack.connected, true)
})

test('접속: 끊기면 다시 붙고, 멈춘 뒤에는 붙지 않는다', async (t) => {
  const { slack, start, emit } = setup(t)
  slack.start()
  await tick()

  emit('disconnected')
  await tick()
  assert.equal(start.mock.callCount(), 2)
  assert.equal(slack.connected, true)

  await slack.stop()
  assert.equal(start.mock.callCount(), 2)
  assert.equal(slack.connected, false)
})

test('놓친 글: 접속해 있고 끝까지 읽으면 needsCatchUp이 꺼지고, 끊기면 다시 켜진다', async (t) => {
  const { slack, emit } = setup(t)
  assert.equal(slack.needsCatchUp, true)
  await slack.catchUp(NOW)
  assert.equal(slack.needsCatchUp, true)

  slack.start()
  await slack.catchUp(NOW)
  assert.equal(slack.needsCatchUp, false)

  emit('disconnected')
  assert.equal(slack.needsCatchUp, true)
})

test('놓친 글: 읽는 사이 끊겼다 붙으면 needsCatchUp이 켜진 채로 남는다', async (t) => {
  const { slack, api, emit } = setup(t)
  slack.start()
  await tick()
  api.respond = () => {
    emit('disconnected')
    return { messages: [] }
  }

  await slack.catchUp(NOW)

  assert.equal(slack.connected, true)
  assert.equal(slack.needsCatchUp, true)
})

test('놓친 글: 채널과 스레드를 페이지 끝까지 읽어 ts 순서로 한 번씩 넘긴다', async (t) => {
  const { slack, seen, requests, api } = setup(t)
  const since = NOW - 100
  const ts = (at: number) => at.toFixed(6)
  const bot = (at: number, more = {}) => ({ ts: ts(at), user: 'U0AAA', ...more })
  const oldThread = bot(NOW - 3 * DAY, { latest_reply: ts(NOW - 10) })
  const quietThread = bot(NOW - 2 * DAY, { latest_reply: ts(NOW - DAY) })
  const broadcast = bot(NOW - 30, { subtype: 'thread_broadcast' })
  const pages: Record<string, object> = {
    'conversations.history:': { messages: [bot(NOW - 20), broadcast], response_metadata: { next_cursor: 'h2' } },
    'conversations.history:h2': { messages: [bot(NOW - 50), quietThread, oldThread] },
    'conversations.replies:': { messages: [oldThread, bot(NOW - 40)], response_metadata: { next_cursor: 'r2' } },
    'conversations.replies:r2': { messages: [broadcast, bot(NOW - 10)] },
  }
  api.respond = (method, args) => pages[`${method}:${args.cursor ?? ''}`]!

  await slack.catchUp(since)

  assert.deepEqual(seen.map((activity) => NOW - activity.at), [50, 40, 30, 20, 10])
  const threads = requests.filter((request) => request.method === 'conversations.replies')
  assert.deepEqual(threads.map((request) => request.args.ts), [oldThread.ts, oldThread.ts])
})

test('놓친 글: 스레드 읽기가 실패하면 던지고 needsCatchUp을 끄지 않는다', async (t) => {
  const { slack, seen, api } = setup(t)
  slack.start()
  const parent = { ts: `${NOW - 5}.000000`, user: 'U0AAA', latest_reply: `${NOW}.000000` }
  api.respond = (method) =>
    method === 'conversations.history' ? { messages: [parent] } : { ok: false, error: 'internal_error' }

  await assert.rejects(slack.catchUp(NOW - 10), /internal_error/)

  assert.equal(slack.needsCatchUp, true)
  assert.deepEqual(seen, [])
})

test('놓친 글: 저장에 실패하면 던지고 needsCatchUp을 끄지 않는다', async (t) => {
  const { slack, api } = setup(t, () => {
    throw new Error('DB 잠김')
  })
  slack.start()
  api.respond = () => ({ messages: [{ ts: `${NOW}.000000`, user: 'U0AAA' }] })

  await assert.rejects(slack.catchUp(NOW - 10), /DB 잠김/)

  assert.equal(slack.needsCatchUp, true)
})

test('DM: 주인님에게 보내고, 실패하면 다시 시도하지 않고 던진다', async (t) => {
  const { slack, requests, api } = setup(t)

  await slack.sendToOwner('든든이 늦음')
  assert.deepEqual(requests, [{ method: 'chat.postMessage', args: { channel: OWNER, text: '든든이 늦음' } }])

  api.respond = () => ({ ok: false, error: 'channel_not_found' })
  await assert.rejects(slack.sendToOwner('든든이 늦음'), /channel_not_found/)
  assert.equal(requests.length, 2)
})

test('채널 알림: 다른 AI가 새 글로 보지 않게 text 없이 첨부로만 보낸다', async (t) => {
  const { slack, requests } = setup(t)

  await slack.postToChannel('든든이 늦음', false)

  assert.equal(requests[0]?.args.channel, CHANNEL)
  assert.equal(requests[0]?.args.text, undefined)
  assert.equal(JSON.parse(requests[0]!.args.attachments!)[0].text, '든든이 늦음')
})

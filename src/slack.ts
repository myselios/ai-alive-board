// 슬랙 글 받기와 해석, 놓친 글 읽기, DM과 채널에 알리기. 글 본문은 돌려주지도, 로그에 남기지도 않는다. 규칙은 PROJECT.md 3번에 있다.
import { SocketModeClient } from '@slack/socket-mode'
import { WebAPIRateLimitedError, WebClient } from '@slack/web-api'

export interface SlackAgent {
  id: number
  slack_user_id: string
  slack_bot_id: string | null
}

export interface SlackConfig {
  ownerId: string
  channelId: string
  agents: SlackAgent[]
}

export interface SlackMessage {
  ts: string
  channel?: string
  subtype?: string
  user?: string
  bot_id?: string
  text?: string
  latest_reply?: string
}

export interface Activity {
  at: number
  calledIds: number[]
  speakerId: number | null
}

export interface SlackOptions {
  appToken: string
  botToken: string
  ownerId: string
  channelId: string
  agents: () => SlackAgent[]
  onActivity: (activity: Activity) => void
}

const REAL_SUBTYPES = [undefined, 'thread_broadcast', 'file_share', 'bot_message']
const NO_REPLY_NEEDED = ['답하지 마', '기다려']
const THREAD_DAYS_SEC = 7 * 24 * 3600
const CONNECT_TIMEOUT_MS = 30_000
const RECONNECT_SEC = 10
// 기본값은 시간 제한이 없고 30분까지 다시 시도한다. 여기서는 바로 실패시키고 부르는 쪽이 다음 1분에 다시 한다.
const WEB_OPTIONS = { timeout: 10_000, retryConfig: { retries: 0 }, rejectRateLimitedCalls: true }

export function interpret(event: SlackMessage, config: SlackConfig): Activity | null {
  if (event.channel !== config.channelId || !REAL_SUBTYPES.includes(event.subtype)) return null
  const speaker = config.agents.find(
    (agent) => agent.slack_user_id === event.user || (agent.slack_bot_id !== null && agent.slack_bot_id === event.bot_id),
  )
  const byOwner = event.user === config.ownerId && !event.bot_id && event.subtype !== 'bot_message'
  const calledIds = byOwner ? findCalled(event.text ?? '', config.agents) : []
  if (!speaker && calledIds.length === 0) return null
  return { at: Number(event.ts), calledIds, speakerId: speaker?.id ?? null }
}

function findCalled(text: string, agents: SlackAgent[]): number[] {
  if (NO_REPLY_NEEDED.some((phrase) => text.includes(phrase))) return []
  const mentioned = new Set([...text.matchAll(/<@([A-Z0-9]+)(?:\|[^>]*)?>/g)].map((match) => match[1]))
  return agents.filter((agent) => mentioned.has(agent.slack_user_id)).map((agent) => agent.id)
}

export function createSlack(options: SlackOptions) {
  const { ownerId, channelId } = options
  const web = new WebClient(options.botToken, WEB_OPTIONS)
  // 라이브러리의 자동 재연결은 네트워크·인증 오류를 잡히지 않는 예외로 던져 프로세스를 죽인다. 그래서 끄고 직접 다시 붙는다.
  const socket = new SocketModeClient({
    appToken: options.appToken,
    autoReconnectEnabled: false,
    clientOptions: { ...WEB_OPTIONS },
  })
  let running = false
  let connecting = false
  let connected = false
  let needsCatchUp = true
  let connectionChanges = 0
  let retryTimer: NodeJS.Timeout | undefined

  function setConnected(value: boolean) {
    connected = value
    needsCatchUp = true
    connectionChanges++
  }

  async function connect() {
    connecting = true
    const timeout = setTimeout(() => socket.disconnect(), CONNECT_TIMEOUT_MS)
    try {
      await socket.start()
    } catch (error) {
      if (!running) return
      const waitSec = error instanceof WebAPIRateLimitedError ? error.retryAfter : RECONNECT_SEC
      console.error(`슬랙 접속 실패. ${waitSec}초 뒤 다시 접속합니다.`)
      retryTimer = setTimeout(connect, waitSec * 1000)
    } finally {
      clearTimeout(timeout)
      connecting = false
    }
  }

  async function handle(message: SlackMessage) {
    const activity = interpret(message, { ownerId, channelId, agents: options.agents() })
    if (activity) await options.onActivity(activity)
  }

  async function readPages(method: string, args: Record<string, unknown>): Promise<SlackMessage[]> {
    const messages: SlackMessage[] = []
    for await (const page of web.paginate(method, { channel: channelId, inclusive: true, limit: 200, ...args })) {
      messages.push(...(page as unknown as { messages: SlackMessage[] }).messages)
    }
    return messages
  }

  socket.on('connected', () => setConnected(true))
  socket.on('disconnected', () => {
    setConnected(false)
    if (running && !connecting) connect()
  })
  socket.on('message', async ({ event, ack }: { event: SlackMessage; ack: () => Promise<void> }) => {
    try {
      await handle(event)
      await ack()
    } catch (error) {
      console.error(`슬랙 글 처리 실패 (ts ${event.ts}):`, error instanceof Error ? error.message : error)
    }
  })

  return {
    get connected() {
      return connected
    },
    get needsCatchUp() {
      return needsCatchUp
    },
    start() {
      running = true
      connect()
    },
    async stop() {
      running = false
      clearTimeout(retryTimer)
      await socket.disconnect()
    },
    /** since(Unix 초) 이후의 글을 다시 읽어 넘긴다. 하나라도 실패하면 던진다. */
    async catchUp(since: number): Promise<void> {
      const changesBefore = connectionChanges
      const weekAgo = Date.now() / 1000 - THREAD_DAYS_SEC
      const history = await readPages('conversations.history', { oldest: Math.min(since, weekAgo).toFixed(6) })
      const threads = history.filter(
        (message) => Number(message.ts) >= weekAgo && message.latest_reply && Number(message.latest_reply) >= since,
      )

      // 채널에도 보낸 답글은 양쪽에서 나오고, 스레드의 첫 글은 답글 목록에도 나온다. ts로 하나만 남긴다.
      const byTs = new Map(history.map((message) => [message.ts, message]))
      for (const { ts } of threads) {
        const replies = await readPages('conversations.replies', { ts, oldest: since.toFixed(6) })
        for (const reply of replies) byTs.set(reply.ts, reply)
      }

      const missed = [...byTs.values()].filter((message) => Number(message.ts) >= since)
      missed.sort((a, b) => Number(a.ts) - Number(b.ts))
      // 채널 기록의 글에는 channel 값이 없다.
      for (const message of missed) await handle({ ...message, channel: channelId })

      // 접속 전이나 끊긴 동안 읽었다면 그 뒤의 글을 놓칠 수 있으므로 다시 읽게 둔다.
      if (connected && connectionChanges === changesBefore) needsCatchUp = false
    },
    async sendToOwner(text: string): Promise<void> {
      await web.chat.postMessage({ channel: ownerId, text })
    },
    /** text를 비우고 첨부로만 보낸다. text가 있으면 클로드 연결이 새 글로 보고 답한다. */
    async postToChannel(text: string, recovered: boolean): Promise<void> {
      const color = recovered ? '#1f7a4d' : '#b3261e'
      await web.chat.postMessage({ channel: channelId, attachments: [{ color, text, fallback: text }] })
    },
  }
}

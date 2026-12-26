import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { openDb } from './db.ts'
import { createDemo } from './demo.ts'
import { createMonitor } from './monitor.ts'
import { renderBoard, type SlackState } from './page.ts'
import { PROBES } from './probes.ts'
import { createSlack } from './slack.ts'
import { createWeb } from './web.ts'

const PORT = 8787
const DATA = fileURLToPath(new URL('../data/', import.meta.url))
const unixNow = () => Math.floor(Date.now() / 1000)

mkdirSync(DATA, { recursive: true })
const db = openDb(`${DATA}board.db`)
const slack = connectSlack()
const monitor = createMonitor(db, PROBES, slack)

/** 비밀값이 하나라도 없으면 null. 그래도 자동화 확인과 화면은 돈다. */
function connectSlack() {
  const { SLACK_APP_TOKEN, SLACK_BOT_TOKEN, OWNER_SLACK_ID, SLACK_CHANNEL_ID } = process.env
  if (!SLACK_APP_TOKEN || !SLACK_BOT_TOKEN || !OWNER_SLACK_ID || !SLACK_CHANNEL_ID) {
    console.log('슬랙 비밀값 4개가 .env에 모두 있지 않아 슬랙 없이 시작합니다. 알림도 보내지 않습니다.')
    return null
  }
  return createSlack({
    appToken: SLACK_APP_TOKEN,
    botToken: SLACK_BOT_TOKEN,
    ownerId: OWNER_SLACK_ID,
    channelId: SLACK_CHANNEL_ID,
    agents: db.agents,
    onActivity: (activity) => monitor.onActivity(activity, unixNow()),
  })
}

function slackState(): SlackState {
  if (!slack) return 'none'
  if (!slack.connected) return 'offline'
  return slack.needsCatchUp ? 'reading' : 'on'
}

function renderHome(): string {
  const { agents, jobs, alerts, meta } = db
  return renderBoard({ agents: agents(), jobs: jobs(), alerts: alerts(), meta: meta(), slack: slackState(), now: unixNow() })
}

async function checkEveryMinute(): Promise<void> {
  try {
    await monitor.check(unixNow())
  } catch (error) {
    console.error('확인 실패. 1분 뒤 다시 합니다:', error)
  }
  setTimeout(checkEveryMinute, 60_000)
}

const web = createWeb(renderHome, await createDemo())
web.listen(PORT, '127.0.0.1', () => {
  console.log(`알림판: http://localhost:${PORT}/`)
  slack?.start()
  void checkEveryMinute()
})

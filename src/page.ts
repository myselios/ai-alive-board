// 알림판 화면. 값을 받아 HTML 문자열로만 바꾼다. 모든 값은 이스케이프한다.
import { readFileSync } from 'node:fs'
import type { Agent, Alert, Job, Meta } from './db.ts'
import { agentStatus, clock, jobStatus, type Status } from './state.ts'

/** none: 슬랙 비밀값이 없음. offline: 끊김. reading: 놓친 글을 아직 다 읽지 못함. */
export type SlackState = 'none' | 'offline' | 'reading' | 'on'

export interface Board {
  agents: Agent[]
  jobs: Job[]
  alerts: Alert[]
  meta: Meta
  slack: SlackState
  now: number
  /** 데모 화면이면 꺼 둔 자동화의 확인 방법 목록. */
  demoDown?: ReadonlySet<string>
}

type Shown = Status | 'unknown'
interface Item {
  name: string
  detail: string
  status: Shown
  trouble: string
  action: string
}

const CSS = readFileSync(new URL('./page.css', import.meta.url), 'utf8')
const STALE_SEC = 180
const KST = 9 * 3600
const LABEL: Record<Shown, string> = {
  alive: '살아 있음',
  late: '늦음',
  stopped: '멈춤',
  new: '첫 신호 대기',
  unknown: '알 수 없음',
}
const ICON: Record<Shown, string> = { alive: '🟢', late: '🟠', stopped: '🔴', new: '⚪', unknown: '⚪' }
const SLACK_NOTE: Record<SlackState, string> = {
  none: '슬랙을 아직 연결하지 않아 AI의 답장을 볼 수 없습니다.',
  offline: '슬랙 연결이 끊겨 다시 접속하고 있습니다.',
  reading: '놓친 슬랙 글을 읽고 있습니다.',
  on: '',
}
const ON = 'stroke="var(--on)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"'
const SHAPE: Record<Shown, string> = {
  alive: `<circle cx="8" cy="8" r="8" fill="currentColor"/><path d="M4.6 8.3l2.3 2.3 4.5-4.9" ${ON}/>`,
  late: `<path d="M8 .8l7.6 14H.4z" fill="currentColor"/><path d="M8 6v4M8 12.4v.1" ${ON}/>`,
  stopped: `<rect width="16" height="16" rx="3" fill="currentColor"/><path d="M5 5l6 6M11 5l-6 6" ${ON}/>`,
  new: '<circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="2"/>',
  unknown: '<circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/>',
}

const esc = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** 오늘이면 "14:32", 아니면 "12월 25일 14:32". */
function when(at: number, now: number): string {
  const day = (sec: number) => new Date((sec + KST) * 1000).toISOString().slice(0, 10)
  if (day(at) === day(now)) return clock(at)
  const [, month, date] = day(at).split('-').map(Number)
  return `${month}월 ${date}일 ${clock(at)}`
}

function duration(sec: number): string {
  const total = Math.max(0, Math.floor(sec / 60))
  const hours = Math.floor(total / 60)
  if (hours === 0) return `${total}분`
  return total % 60 ? `${hours}시간 ${total % 60}분` : `${hours}시간`
}

const button = (action: string, text: string) =>
  `<form method="post" action="/demo?${esc(action)}"><button>${esc(text)}</button></form>`

function agentItem(agent: Agent, board: Board): Item {
  const { now, slack, demoDown } = board
  const open = agent.open_call_at
  const limit = `답장 기한 ${duration(agent.limit_sec)}${agent.quiet_night ? '(밤 제외)' : ''}`
  const last = agent.last_message_at === null ? '' : `, 마지막 글 ${when(agent.last_message_at, now)}`
  const action = open === null ? button(`do=call&id=${agent.id}`, '부르기') : button(`do=reply&id=${agent.id}`, '답장 보내기')
  return {
    name: agent.name,
    detail: open === null ? `기다리는 호출 없음${last}` : `${when(open, now)}에 부름, ${duration(now - open)}째. ${limit}`,
    status: slack === 'on' ? agentStatus(agent, now) : 'unknown',
    trouble: open === null ? '' : `${duration(now - open)}째 답이 없습니다`,
    action: demoDown ? action : '',
  }
}

function jobItem(job: Job, board: Board): Item {
  const { now, demoDown } = board
  const down = demoDown?.has(job.probe)
  return {
    name: job.name,
    detail: job.last_ping_at === null ? '아직 신호를 받지 못함' : `마지막 신호 ${when(job.last_ping_at, now)}`,
    status: jobStatus(job, now),
    trouble: `${duration(now - (job.last_ping_at ?? job.created_at))}째 신호가 없습니다`,
    action: demoDown ? button(`do=${down ? 'up' : 'down'}&id=${job.probe}`, down ? '다시 켜기' : '끄기') : '',
  }
}

function renderNow(items: Item[], { meta, now, slack }: Board): string {
  const section = (tone: string, title: string, text: string) =>
    `<section class="now ${tone}"><h1>${esc(title)}</h1><p>${esc(text)}</p></section>`

  if (meta.last_check_at === null) return section('', '첫 확인을 기다리고 있습니다', '1분 안에 결과가 나옵니다.')
  if (now - meta.last_check_at > STALE_SEC) {
    const text = `마지막 확인이 ${when(meta.last_check_at, now)}입니다. 아래 내용은 지금과 다를 수 있습니다.`
    return section('unknown', '감시가 멈췄을 수 있습니다', text)
  }
  const bad = items.filter(({ status }) => status === 'late' || status === 'stopped')
  const tone = bad.some(({ status }) => status === 'stopped') ? 'stopped' : 'late'
  if (bad.length === 1) return section(tone, `${bad[0]!.name}, ${bad[0]!.trouble}`, bad[0]!.detail)
  if (bad.length > 1) return section(tone, `${bad.length}곳에서 응답이 없습니다`, bad.map(({ name }) => name).join(', '))
  if (slack !== 'on') return section('', '자동화에는 문제가 없습니다', SLACK_NOTE[slack])
  return section('', '발견된 문제가 없습니다', '부르지 않은 AI가 꺼져 있는지는 알 수 없습니다.')
}

const renderItem = ({ name, detail, status, action }: Item) =>
  `<li class="item"><div><b>${esc(name)}</b><span>${esc(detail)}</span></div>
<span class="st ${status}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${SHAPE[status]}</svg>${LABEL[status]}</span>${action}</li>`

function renderGroup(title: string, items: Item[], empty: string, note = ''): string {
  const list = items.length ? `<ul>${items.map(renderItem).join('')}</ul>` : `<p class="empty">${empty}</p>`
  return `<section class="group"><h2>${title}</h2>${note && `<p class="note">${note}</p>`}${list}</section>`
}

function renderAlerts(alerts: Alert[], now: number): string {
  const rows = alerts.map(({ created_at, text }) => `<li><time>${when(created_at, now)}</time><span>${esc(text)}</span></li>`)
  const list = rows.length ? `<ul class="log">${rows.join('')}</ul>` : '<p class="empty">아직 보낸 알림이 없습니다.</p>'
  return `<section><h2>최근 알림</h2>${list}</section>`
}

const DEMO_BAR = `<section class="demo" aria-label="데모 조작"><span>가짜 데이터로 움직이는 데모입니다. AI를 부르고 시간을 넘겨 보세요.</span>
<div>${button('do=skip&id=1', '1분 뒤')}${button('do=skip&id=5', '5분 뒤')}${button('do=skip&id=30', '30분 뒤')}${button('do=reset', '처음으로')}</div></section>`

/** 슬랙에 올릴 글. 화면과 같은 내용을 한 줄씩 적는다. */
export function renderText(board: Board): string {
  const items = [...board.agents.map((agent) => agentItem(agent, board)), ...board.jobs.map((job) => jobItem(job, board))]
  return items.map(({ name, detail, status }) => `${ICON[status]} ${name}: ${LABEL[status]} (${detail})`).join('\n')
}

export function renderBoard(board: Board): string {
  const { alerts, meta, slack, now, demoDown } = board
  const agents = board.agents.map((agent) => agentItem(agent, board))
  const jobs = board.jobs.map((job) => jobItem(job, board))
  const checked = meta.last_check_at === null ? '아직 확인하지 않음' : `마지막 확인 ${when(meta.last_check_at, now)}`
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${demoDown ? '' : '<meta http-equiv="refresh" content="30">'}
<title>${demoDown ? '생존 알림판 데모' : '생존 알림판'}</title>
<style>${CSS}</style>
<header><b>생존 알림판</b><span>${checked}</span></header>
${demoDown ? DEMO_BAR : ''}
<main>${renderNow([...agents, ...jobs], board)}
<div class="board"><div>${renderGroup('AI', agents, '등록한 AI가 없습니다.', SLACK_NOTE[slack])}${renderGroup('자동화', jobs, '등록한 자동화가 없습니다.')}</div>
${renderAlerts(alerts, now)}</div></main>
</html>
`
}

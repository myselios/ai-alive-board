// 깃허브 이슈를 읽어 진행 대시보드(progress.html)를 만들고 연다. 실행: npm run progress
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** 이슈를 단계별로 묶는다. [확인] 이슈가 닫힌 단계만 끝난 것으로 보고, 첫 번째 안 끝난 단계가 지금 단계다. */
export function groupStages(issues, today) {
  const byName = new Map()
  for (const issue of issues) {
    if (!issue.milestone) continue
    const { title: name, dueOn } = issue.milestone
    if (!byName.has(name)) byName.set(name, { name, due: dueOn.slice(0, 10), tasks: [], confirm: null })
    const stage = byName.get(name)
    if (issue.labels.some((label) => label.name === '확인')) stage.confirm = issue
    else stage.tasks.push(issue)
  }
  const stages = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  const current = stages.findIndex((s) => s.confirm?.state !== 'CLOSED')
  return stages.map((s, i) => {
    const done = current === -1 || i < current
    return {
      ...s,
      tasks: s.tasks.sort((a, b) => a.number - b.number),
      status: done ? 'done' : i === current ? 'now' : 'next',
      overdue: !done && today > s.due,
      readyToConfirm: i === current && s.confirm !== null && s.tasks.every((t) => t.state === 'CLOSED'),
    }
  })
}

const STATUS = { done: '확인 완료', now: '지금 단계', next: '대기' }

function renderStage(stage) {
  const closed = stage.tasks.filter((t) => t.state === 'CLOSED').length
  const tasks = stage.tasks
    .map((t) => {
      const done = t.state === 'CLOSED'
      return `<li><a href="${esc(t.url)}">${esc(t.title)}</a><span class="${done ? 'ok' : ''}">${done ? '완료' : '할 일'}</span></li>`
    })
    .join('')
  const confirm = stage.readyToConfirm
    ? `<a class="button" href="${esc(stage.confirm.url)}">확인하러 가기</a><p>결과를 보신 뒤 열린 이슈를 닫으면 다음 단계로 넘어갑니다.</p>`
    : ''
  return `<section class="${stage.status}">
<h2>${esc(stage.name)} <small>${STATUS[stage.status]}</small></h2>
<p class="${stage.overdue ? 'late' : ''}">마감 ${esc(stage.due)}${stage.overdue ? ' · 마감 지남' : ''} · 할 일 ${closed}/${stage.tasks.length}</p>
<ul>${tasks}</ul>${confirm}
</section>`
}

export function renderPage(stages, madeAt) {
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>진행 대시보드</title>
<style>
:root{--bg:#f4f5f2;--card:#fff;--ink:#1d211e;--sub:#5d655f;--line:#d9ddd6;--ok:#1f7a4d;--late:#b3261e}
@media(prefers-color-scheme:dark){:root{--bg:#151816;--card:#1e2320;--ink:#eceee9;--sub:#a4ada6;--line:#343b36;--ok:#63c993;--late:#ff8a80}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 -apple-system,"Apple SD Gothic Neo",sans-serif}
main{max-width:720px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:22px;margin:0}h2{font-size:17px;margin:0}small{color:var(--sub);font-weight:400}
p{margin:4px 0;color:var(--sub)}
section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin-top:12px}
.now{border:2px solid var(--ok)}.done small,.ok{color:var(--ok)}.late{color:var(--late);font-weight:700}
ul{list-style:none;margin:8px 0 0;padding:0}
li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line)}
li span{white-space:nowrap}a{color:inherit}
.button{display:inline-block;margin-top:12px;padding:8px 14px;border-radius:8px;background:var(--ok);color:var(--card);font-weight:700;text-decoration:none}
</style>
<main>
<h1>생존 알림판 진행 상황</h1>
<p>${esc(madeAt)}에 만든 화면입니다. 새로 보려면 npm run progress를 다시 실행하세요.</p>
${stages.map(renderStage).join('\n')}
</main>
</html>
`
}

function main() {
  const fields = 'number,title,state,url,labels,milestone'
  const args = ['issue', 'list', '--state', 'all', '--limit', '200', '--json', fields]
  const issues = JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 30_000 }))
  const now = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' })
  writeFileSync('progress.html', renderPage(groupStages(issues, now.slice(0, 10)), now.slice(5, 16)))
  execFileSync('open', ['progress.html'])
}

if (import.meta.main) main()

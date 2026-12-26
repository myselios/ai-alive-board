import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupStages, renderPage } from '../scripts/progress.mjs'

const issue = (number, stage, title, state = 'OPEN', confirm = false) => ({
  number,
  title,
  state,
  url: `https://example.test/${number}`,
  labels: confirm ? [{ name: '확인' }] : [],
  milestone: { title: stage, dueOn: stage === '1 기획' ? '2026-12-29T00:00:00Z' : '2026-12-30T00:00:00Z' },
})

test('확인 이슈가 열려 있으면 할 일이 다 끝나도 그 단계에 머문다', () => {
  const issues = [
    issue(3, '2 깃', '저장소'),
    issue(2, '1 기획', '[확인] 1 기획', 'OPEN', true),
    issue(1, '1 기획', '범위', 'CLOSED'),
  ]

  const stages = groupStages(issues, '2026-12-26')

  assert.deepEqual(stages.map((s) => [s.name, s.status]), [['1 기획', 'now'], ['2 깃', 'next']])
  assert.equal(stages[0].readyToConfirm, true)
})

test('확인 이슈를 닫으면 다음 단계로 넘어간다', () => {
  const issues = [
    issue(2, '1 기획', '[확인] 1 기획', 'CLOSED', true),
    issue(3, '2 깃', '저장소'),
    issue(5, '2 깃', '[확인] 2 깃', 'OPEN', true),
  ]

  const stages = groupStages(issues, '2026-12-26')

  assert.deepEqual(stages.map((s) => s.status), ['done', 'now'])
  assert.equal(stages[1].readyToConfirm, false)
})

test('마감 당일은 지난 마감이 아니고 다음 날부터 지난 마감이다', () => {
  const issues = [issue(2, '1 기획', '[확인] 1 기획', 'OPEN', true)]

  assert.equal(groupStages(issues, '2026-12-29')[0].overdue, false)
  assert.equal(groupStages(issues, '2026-12-30')[0].overdue, true)
})

test('이슈 제목의 HTML은 이스케이프한다', () => {
  const stages = groupStages([issue(1, '1 기획', '<script>x</script>')], '2026-12-26')

  const html = renderPage(stages, '12-26 22:30')

  assert.equal(html.includes('<script>x'), false)
  assert.equal(html.includes('&lt;script&gt;x'), true)
})

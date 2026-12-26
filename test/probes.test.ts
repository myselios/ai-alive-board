import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failReason, isRunning, logChange, parseGeneratedAt } from '../src/probes.ts'

// 실제 launchctl print 출력을 줄인 것. 하위 항목은 탭 두 개로 시작한다.
const printed = (top: string[], nestedState = 'active') =>
  [
    'gui/501/com.dg.slack-claude-bridge = {',
    ...top.map((line) => `\t${line}`),
    '',
    '\tresource coalition = {',
    `\t\tstate = ${nestedState}`,
    '\t\tpid = 7',
    '\t}',
    '}',
  ].join('\n')

test('클로드 연결: 최상위 state가 running이고 pid가 있으면 실행 중', () => {
  assert.equal(isRunning(printed(['state = running', 'runs = 1', 'pid = 55953'])), true)
})

test('클로드 연결: 하위 항목만 running이면 실행 중이 아님', () => {
  assert.equal(isRunning(printed(['state = not running'], 'running')), false)
})

test('클로드 연결: 최상위 pid가 없거나 출력이 비면 실행 중이 아님', () => {
  assert.equal(isRunning(printed(['state = running'])), false)
  assert.equal(isRunning(''), false)
})

test('서버: generated_at의 한국 시간을 Unix 초로 바꾼다', () => {
  const at = Date.UTC(2026, 11, 26, 13, 30, 2) / 1000

  assert.equal(parseGeneratedAt('{"generated_at": "2026-12-26T22:30:02+09:00", "jobs": []}'), at)
  assert.equal(parseGeneratedAt('{"generated_at": "2026-12-26T22:30:02.987654+09:00"}'), at)
})

test('서버: 내용이 깨졌으면 null', () => {
  const broken = ['', '{"generated_at": "2026-12', 'null', '{}', '{"generated_at": 5}', '{"generated_at": "곧"}']

  assert.deepEqual(broken.map(parseGeneratedAt), broken.map(() => null))
})

test('실패 이유: 시간 초과, stderr 마지막 줄, 오류 메시지 순으로 한 줄을 고른다', () => {
  assert.equal(failReason({ message: 'Command failed', killed: true, stderr: '' }), '시간 초과')
  assert.equal(failReason({ message: 'Command failed', stderr: '경고\r\nConnection refused\r\n' }), 'Connection refused')
  assert.equal(failReason({ message: 'spawn ssh ENOENT' }), 'spawn ssh ENOENT')
})

test('로그: 정상과 실패가 바뀔 때만 이름별로 찍는다', (t) => {
  const log = t.mock.method(console, 'log', () => {})

  logChange('가', null)
  logChange('가', '끊김')
  logChange('가', '끊김')
  logChange('나', '끊김')
  logChange('가', null)
  logChange('가', null)

  assert.deepEqual(
    log.mock.calls.map((call) => call.arguments[0]),
    ['가 확인 실패: 끊김', '나 확인 실패: 끊김', '가 확인: 다시 정상'],
  )
})

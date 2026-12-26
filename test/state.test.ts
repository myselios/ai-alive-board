import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agentStatus, applyCall, applyMessage, jobStatus } from '../src/state.ts'

const MIN = 60
const kst = (text: string) => Date.parse(`${text}+09:00`) / 1000
const NOON = kst('2026-12-26T12:00:00')

const idle = { last_message_at: null, last_call_at: null, open_call_at: null }
const agent = (limitMin: number, quiet_night = 0) => ({ ...idle, limit_sec: limitMin * MIN, quiet_night })
const job = (last_ping_at: number | null) => ({
  period_sec: 5 * MIN,
  grace_sec: 10 * MIN,
  created_at: NOON,
  last_ping_at,
})

test('AI: 기한까지는 살아 있음, 1초 넘으면 늦음, 2배를 넘으면 멈춤', () => {
  const called = applyCall(agent(20), NOON)

  assert.equal(agentStatus(called, NOON + 20 * MIN), 'alive')
  assert.equal(agentStatus(called, NOON + 20 * MIN + 1), 'late')
  assert.equal(agentStatus(called, NOON + 40 * MIN), 'late')
  assert.equal(agentStatus(called, NOON + 40 * MIN + 1), 'stopped')
})

test('AI: 부르지 않았으면 오래 조용해도 살아 있음', () => {
  assert.equal(agentStatus(agent(10), NOON + 100 * 60 * MIN), 'alive')
})

test('밤을 재지 않는 AI: 22:55에 부르면 7시부터 남은 10분을 잰다', () => {
  const called = applyCall(agent(15, 1), kst('2026-12-26T22:55:00'))

  assert.equal(agentStatus(called, kst('2026-12-27T03:00:00')), 'alive')
  assert.equal(agentStatus(called, kst('2026-12-27T07:10:00')), 'alive')
  assert.equal(agentStatus(called, kst('2026-12-27T07:10:01')), 'late')
})

test('밤을 재지 않는 AI: 자정 넘어 새벽에 불러도 7시부터 잰다', () => {
  const called = applyCall(agent(15, 1), kst('2026-12-27T02:00:00'))

  assert.equal(agentStatus(called, kst('2026-12-27T07:15:00')), 'alive')
  assert.equal(agentStatus(called, kst('2026-12-27T07:15:01')), 'late')
})

test('밤에도 재는 AI: 23시 이후에도 기한이 흐른다', () => {
  const called = applyCall(agent(15), kst('2026-12-26T22:55:00'))

  assert.equal(agentStatus(called, kst('2026-12-26T23:10:01')), 'late')
})

test('다시 불러도 처음 부른 시각을 유지한다', () => {
  const twice = applyCall(applyCall(agent(10), NOON), NOON + 5 * MIN)

  assert.equal(twice.open_call_at, NOON)
})

test('답하면 기다리는 호출이 없어진다', () => {
  const answered = applyMessage(applyCall(agent(10), NOON), NOON + MIN)

  assert.equal(answered.open_call_at, null)
})

test('답이 호출보다 먼저 도착해도 답한 것으로 본다', () => {
  const answered = applyCall(applyMessage(agent(10), NOON + MIN), NOON)

  assert.equal(answered.open_call_at, null)
})

test('이미 답한 호출이 다시 도착해도 되살아나지 않는다', () => {
  const answered = applyMessage(applyCall(agent(10), NOON), NOON + MIN)

  assert.deepEqual(applyCall(answered, NOON), answered)
})

test('두 호출 사이의 답이 늦게 도착하면 나중 호출은 계속 기다린다', () => {
  const calledTwice = applyCall(applyCall(agent(10), NOON), NOON + 5 * MIN)

  const result = applyMessage(calledTwice, NOON + 2 * MIN)

  assert.equal(result.open_call_at, NOON + 5 * MIN)
})

test('호출보다 앞선 글은 답이 아니다', () => {
  const called = applyCall(agent(10), NOON)

  assert.equal(applyMessage(called, NOON - MIN).open_call_at, NOON)
})

test('자동화: 주기+여유까지 살아 있음, 넘으면 늦음, 주기×2+여유를 넘으면 멈춤', () => {
  assert.equal(jobStatus(job(NOON), NOON + 15 * MIN), 'alive')
  assert.equal(jobStatus(job(NOON), NOON + 15 * MIN + 1), 'late')
  assert.equal(jobStatus(job(NOON), NOON + 20 * MIN), 'late')
  assert.equal(jobStatus(job(NOON), NOON + 20 * MIN + 1), 'stopped')
})

test('자동화: 첫 신호 전에는 등록한 때부터 재고, 넘으면 늦음', () => {
  assert.equal(jobStatus(job(null), NOON + 15 * MIN), 'new')
  assert.equal(jobStatus(job(null), NOON + 15 * MIN + 1), 'late')
})

test('자동화: 맥이 깨어나면 그때부터 기한을 다시 잰다', () => {
  const wokeAt = NOON + 8 * 60 * MIN

  assert.equal(jobStatus(job(NOON), wokeAt + 15 * MIN, wokeAt), 'alive')
  assert.equal(jobStatus(job(NOON), wokeAt + 15 * MIN + 1, wokeAt), 'late')
})

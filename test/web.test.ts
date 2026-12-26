import assert from 'node:assert/strict'
import { request as send } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, test } from 'node:test'
import { createDemo } from '../src/demo.ts'
import { createWeb } from '../src/web.ts'

const demo = await createDemo()
const web = createWeb(() => '<h1>실제 알림판</h1>', demo)
before(() => new Promise<void>((done) => web.listen(0, '127.0.0.1', done)))
after(() => web.close())
beforeEach(() => demo.act('reset', null))

function request(path: string, { host = 'localhost', method = 'GET' } = {}): Promise<{ status: number | undefined; body: string }> {
  const { port } = web.address() as AddressInfo
  return new Promise((resolve, reject) => {
    const req = send({ port, path, method, host: '127.0.0.1', headers: { host } }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => (body += chunk))
      res.on('end', () => resolve({ status: res.statusCode, body }))
    })
    req.on('error', reject).end()
  })
}
const press = (query: string) => request(`/demo?${query}`, { method: 'POST' })
const headline = async () => (await request('/demo')).body.match(/<h1>(.*?)<\/h1>/)?.[1]
const alerts = async () => [...(await request('/demo')).body.matchAll(/<\/time><span>(.*?)<\/span>/g)].map((match) => match[1])

test('첫 화면이 열린다', async () => {
  const res = await request('/')

  assert.equal(res.status, 200)
  assert.match(res.body, /실제 알림판/)
})

test('다른 사이트 이름으로 들어온 요청과 없는 주소는 거절한다', async () => {
  assert.equal((await request('/', { host: 'evil.test' })).status, 403)
  assert.equal((await request('/demo?do=reset', { host: 'evil.test', method: 'POST' })).status, 403)
  assert.equal((await request('/none')).status, 404)
  assert.equal((await request('/', { method: 'POST' })).status, 404)
})

test('데모: 부르고 기한을 넘기면 늦음, 답하면 돌아옴을 한 번씩 알린다', async () => {
  assert.equal((await press('do=call&id=1')).status, 303)
  await press('do=skip&id=5')
  assert.equal(await headline(), '발견된 문제가 없습니다')

  await press('do=skip&id=5')
  await press('do=skip&id=1')
  assert.match((await headline())!, /^글쓰기 AI, 1\d분째 답이 없습니다$/)
  assert.equal((await alerts()).length, 1)

  await press('do=reply&id=1')
  assert.equal(await headline(), '발견된 문제가 없습니다')
  assert.deepEqual(await alerts(), [
    '[글쓰기 AI] 상태 전환 완료: 살아 있음. 11분 걸렸습니다.',
    '[글쓰기 AI] 09:00 호출에 10분 넘게 답이 없습니다.',
  ])
})

test('데모: 답장 직후 다시 불러도 새 호출로 센다', async () => {
  for (const query of ['do=call&id=2', 'do=reply&id=2', 'do=call&id=2', 'do=skip&id=30']) await press(query)

  assert.equal((await alerts()).length, 1)
})

test('데모: 자동화를 끄면 늦음, 다시 켜면 돌아옴을 알린다', async () => {
  await press('do=down&id=server')
  await press('do=skip&id=30')
  assert.match((await headline())!, /^리눅스 서버, 30분째 신호가 없습니다$/)

  await press('do=up&id=server')
  await press('do=skip&id=1')
  assert.deepEqual(await alerts(), ['[리눅스 서버] 상태 전환 완료: 살아 있음', '[리눅스 서버] 15분 넘게 맥에서 서버 신호를 받지 못했습니다.'])
})

test('데모: 모르는 값은 무시한다', async () => {
  for (const query of ['do=skip&id=99999999', 'do=call&id=9', 'do=down&id=x', '']) {
    assert.equal((await press(query)).status, 303)
  }
  assert.equal(await headline(), '발견된 문제가 없습니다')
})

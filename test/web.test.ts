import assert from 'node:assert/strict'
import { get } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { createWeb } from '../src/web.ts'

const web = createWeb()
before(() => new Promise<void>((done) => web.listen(0, '127.0.0.1', done)))
after(() => web.close())

function request(path: string, host = 'localhost'): Promise<{ status: number | undefined; body: string }> {
  const { port } = web.address() as AddressInfo
  return new Promise((resolve, reject) => {
    get({ port, path, host: '127.0.0.1', headers: { host } }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => (body += chunk))
      res.on('end', () => resolve({ status: res.statusCode, body }))
    }).on('error', reject)
  })
}

test('첫 화면이 열린다', async () => {
  const res = await request('/')

  assert.equal(res.status, 200)
  assert.match(res.body, /생존 알림판/)
})

test('다른 사이트 이름으로 들어온 요청은 거절한다', async () => {
  assert.equal((await request('/', 'evil.test')).status, 403)
})

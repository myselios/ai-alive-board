import { createServer, type Server } from 'node:http'

/** 화면 서버. 요청의 Host가 이 맥이 아니면 거절해, 다른 사이트가 알림판을 읽지 못하게 한다. */
export function createWeb(): Server {
  return createServer((req, res) => {
    const host = (req.headers.host ?? '').replace(/:\d+$/, '')
    if (host !== 'localhost' && host !== '127.0.0.1') {
      res.writeHead(403).end()
      return
    }
    if (req.url !== '/') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end('<!doctype html><html lang="ko"><meta charset="utf-8"><title>생존 알림판</title><h1>생존 알림판</h1></html>')
  })
}

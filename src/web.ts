import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { Demo } from './demo.ts'

const HTML = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
}

/** 화면 서버. 요청의 Host가 이 맥이 아니면 거절해, 다른 사이트가 알림판을 읽지 못하게 한다. */
export function createWeb(renderHome: () => string, demo: Demo): Server {
  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const host = (req.headers.host ?? '').replace(/:\d+$/, '')
    if (host !== 'localhost' && host !== '127.0.0.1') {
      res.writeHead(403).end()
      return
    }
    const [path, query] = (req.url ?? '').split('?')
    if (req.method === 'POST' && path === '/demo') {
      const params = new URLSearchParams(query)
      await demo.act(params.get('do'), params.get('id'))
      res.writeHead(303, { location: '/demo' }).end()
      return
    }
    if (req.method !== 'GET' || (path !== '/' && path !== '/demo')) {
      res.writeHead(404).end()
      return
    }
    const html = path === '/' ? renderHome() : demo.render()
    res.writeHead(200, HTML).end(html)
  }

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error('화면을 만들지 못함:', error)
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('화면을 만들지 못했습니다. 로그를 확인해 주세요.')
    })
  })
}

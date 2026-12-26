// 클로드 연결과 서버 확인. 마지막 신호 시각을 Unix 초로, 확인하지 못하면 null로 돌려준다. 읽기만 한다.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const LIMIT = { timeout: 15_000, killSignal: 'SIGKILL' } as const
const BRIDGE = 'com.dg.slack-claude-bridge'
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', 'selios-desktop']

/** launchctl print 출력에서 탭 하나로 시작하는 최상위 줄만 본다. 하위 항목에도 state 줄이 있다. */
export function isRunning(output: string): boolean {
  return /^\tstate = running$/m.test(output) && /^\tpid = \d+$/m.test(output)
}

/** jobs.json의 generated_at을 Unix 초로. 내용이 깨졌으면 null. */
export function parseGeneratedAt(text: string): number | null {
  try {
    const { generated_at } = JSON.parse(text)
    const at = typeof generated_at === 'string' ? Date.parse(generated_at) : NaN
    return Number.isNaN(at) ? null : Math.floor(at / 1000)
  } catch {
    return null
  }
}

/** execFile 오류를 로그 한 줄로. ssh와 launchctl은 경고를 먼저, 실제 원인을 마지막 줄에 쓴다. */
export function failReason(error: { message: string; killed?: boolean; stderr?: string }): string {
  if (error.killed) return '시간 초과'
  return (error.stderr?.trim() || error.message).split('\n').at(-1)!.trim()
}

const failing = new Set<string>()

/** 1분마다 불리므로 정상과 실패가 바뀔 때만 찍는다. reason이 null이면 정상. */
export function logChange(name: string, reason: string | null): void {
  if (failing.has(name) === (reason !== null)) return
  if (reason === null) failing.delete(name)
  else failing.add(name)
  console.log(reason === null ? `${name} 확인: 다시 정상` : `${name} 확인 실패: ${reason}`)
}

async function probe(
  name: string,
  file: string,
  args: string[],
  read: (output: string) => number | null,
  unreadable: string,
): Promise<number | null> {
  try {
    const at = read((await run(file, args, LIMIT)).stdout)
    logChange(name, at === null ? unreadable : null)
    return at
  } catch (error) {
    logChange(name, failReason(error as Error))
    return null
  }
}

export function probeBridge(now: number): Promise<number | null> {
  const args = ['print', `gui/${process.getuid!()}/${BRIDGE}`]
  return probe('클로드 연결', 'launchctl', args, (output) => (isRunning(output) ? now : null), '실행 중이 아님')
}

export function probeServer(): Promise<number | null> {
  const args = [...SSH, 'cat ~/work/dg_money/data/published/jobs.json']
  return probe('리눅스 서버', 'ssh', args, parseGeneratedAt, 'jobs.json에서 generated_at을 읽을 수 없음')
}

/** jobs 테이블의 probe 값으로 고른다. */
export const PROBES = { bridge: probeBridge, server: probeServer }

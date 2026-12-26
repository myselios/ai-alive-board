import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { AgentCalls, AgentRule, JobTiming } from './state.ts'

export interface Agent extends AgentCalls, AgentRule {
  id: number
  name: string
  slack_user_id: string
  slack_bot_id: string | null
  alerted_at: number | null
}

export interface Job extends JobTiming {
  id: number
  name: string
  probe: string
  alerted_at: number | null
}

export interface Alert {
  created_at: number
  text: string
}

export interface Meta {
  last_check_at: number | null
  last_sync_at: number
}

export type Db = ReturnType<typeof openDb>

export function openDb(path: string) {
  const sql = new DatabaseSync(path)
  sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))

  return {
    sql,
    agents: () => sql.prepare('SELECT * FROM agents ORDER BY id').all() as unknown as Agent[],
    jobs: () => sql.prepare('SELECT * FROM jobs ORDER BY id').all() as unknown as Job[],
    alerts: () => sql.prepare('SELECT created_at, text FROM alerts ORDER BY id DESC LIMIT 20').all() as unknown as Alert[],
    meta: () => sql.prepare('SELECT * FROM meta').get() as unknown as Meta,

    saveCalls(agent: Agent) {
      sql
        .prepare('UPDATE agents SET last_message_at = ?, last_call_at = ?, open_call_at = ?, alerted_at = ? WHERE id = ?')
        .run(agent.last_message_at, agent.last_call_at, agent.open_call_at, agent.alerted_at, agent.id)
    },
    /** 알림을 보내는 사이에 답이 왔으면 적지 않고 false를 돌려준다. */
    markAgentAlerted: (agent: Agent, at: number) =>
      sql.prepare('UPDATE agents SET alerted_at = ? WHERE id = ? AND open_call_at = ?').run(at, agent.id, agent.open_call_at)
        .changes === 1,
    markJobAlerted: (job: Job, at: number | null) =>
      void sql.prepare('UPDATE jobs SET alerted_at = ? WHERE id = ?').run(at, job.id),
    savePing: (job: Job, at: number) => void sql.prepare('UPDATE jobs SET last_ping_at = ? WHERE id = ?').run(at, job.id),
    addAlert: (at: number, text: string) =>
      void sql.prepare('INSERT INTO alerts (created_at, text) VALUES (?, ?)').run(at, text),
    saveCheck: (at: number) => void sql.prepare('UPDATE meta SET last_check_at = ?').run(at),
    saveSync: (at: number) => void sql.prepare('UPDATE meta SET last_sync_at = ?').run(at),
  }
}

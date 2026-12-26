-- 시각은 모두 Unix 초(UTC). 켤 때마다 실행하므로 여러 번 실행해도 결과가 같아야 한다.
CREATE TABLE IF NOT EXISTS agents (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  slack_user_id TEXT NOT NULL UNIQUE,
  slack_bot_id TEXT UNIQUE,
  limit_sec INTEGER NOT NULL CHECK (limit_sec > 0),
  quiet_night INTEGER NOT NULL DEFAULT 0,  -- 1이면 밤에는 기한을 재지 않음
  last_message_at REAL,   -- 마지막으로 글을 쓴 시각
  last_call_at REAL,      -- 마지막으로 부른 시각. 순서가 뒤바뀐 글을 처리할 때 씀
  open_call_at REAL,      -- 답을 기다리는 첫 호출. 없으면 NULL
  alerted_at INTEGER      -- 이번 지연을 알린 시각. 없으면 NULL
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  probe TEXT NOT NULL UNIQUE,   -- 확인 방법: bridge 또는 server
  period_sec INTEGER NOT NULL CHECK (period_sec > 0),
  grace_sec INTEGER NOT NULL CHECK (grace_sec >= 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),  -- 첫 신호 전에는 이 시각부터 기한을 잼
  last_ping_at INTEGER,
  alerted_at INTEGER
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_check_at INTEGER,         -- 마지막으로 확인을 마친 시각
  last_sync_at INTEGER NOT NULL  -- 이때까지의 슬랙 글은 빠짐없이 읽음
);

INSERT OR IGNORE INTO meta (id, last_sync_at) VALUES (1, unixepoch());
INSERT OR IGNORE INTO jobs (name, probe, period_sec, grace_sec) VALUES
  ('클로드 연결', 'bridge', 60, 120),
  ('리눅스 서버', 'server', 300, 600);

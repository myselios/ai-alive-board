# AI·자동화 생존 알림판: 시작 문서

새 클로드 세션이 이 파일 하나만 읽고 시작할 수 있게 정리했습니다.
작성일 2026-12-26 · 목표일 2027-01-10 · 상태: **기획 승인됨 (코드 없음)**. 결정은 11번에 있음

## 0. 시작하는 법

1. 터미널에서 이 폴더를 열고 클로드를 켭니다.
   ```bash
   cd ~/work/ai-alive-board && claude
   ```
2. 이렇게 말합니다.
   > PROJECT.md를 끝까지 읽고, 깃허브 이슈에서 지금 단계를 찾아 이어서 진행해 줘. 단계마다 내 확인을 받아.
3. 프로토타입을 먼저 봅니다. 아래 명령이 이 문서에서 화면을 꺼내 브라우저로 엽니다.
   ```bash
   awk '/^```html prototype/{f=1;next} /^```$/{f=0} f' PROJECT.md > prototype.html && open prototype.html
   ```

**클로드에게:** 저장소 만들기, PR 합치기, 자동 실행 등록은 클로드가 한다. 로그인, 비밀값 입력, 슬랙 앱 만들기와 초대, `[확인]` 이슈 닫기, 글 올리기는 주인님이 한다. 단계가 끝나면 결과를 보여주고, 주인님이 확인한 뒤 다음 단계로 간다.

## 1. 목적

**만드는 이유**
- 제품 하나를 기획부터 공개까지 끝내 보며 감을 익힌다. 만드는 일은 AI가 하고 주인님은 단계마다 확인한다. 판매는 이번 목표가 아니다.
- AI를 불렀는데 답 없이 사라지는 불편을 해결한다. 만들면 바로 쓴다.

**한 문장:** AI 여럿과 자동화를 쓰는 사람이, 무언가 멈췄을 때 직접 확인하지 않아도 알게 된다.

**성공 기준**
1. 기한이 지나고 1분 안팎에 알림이 온다.
2. 일주일 동안 헛알림이 2번 이하다.
3. 6단계를 모두 끝내고 레퍼런스 글 하나를 공개한다.

**이번에 안 하는 것:** 결제, 회원가입, 여러 사용자, AI 자동으로 깨우기, 카카오톡 알림, 설정 화면(등록은 SQL로 함), 리눅스 서버의 개별 작업 감시(이미 텔레그램으로 알림), 맥 밖에서 알림판 열기

**실패로 볼 것:** 기능을 늘리다 1/10에 공개하지 못하는 것. 늦어지면 날짜가 아니라 기능을 줄인다.

## 2. 참고한 제품

[Healthchecks.io](https://healthchecks.io/pricing/): 예약 작업이 신호를 보내고, 제때 신호가 없으면 알려준다.
- 작업 20개까지 무료다. 그래서 감시 기능만으로는 팔기 어렵다.
- 월 매출 32,600달러라는 [소개 글](https://www.thecompanymachine.com/companies/healthchecks-io/)이 있으나 검증된 수치는 아니다.

**우리가 다른 점:** 신호가 끊긴 것뿐 아니라 **불렀는데 답이 없는 것**까지 본다. 이름, 디자인, 문구, 코드는 가져오지 않는다.

## 3. 규칙

### AI 호출

| 구분 | 규칙 |
|---|---|
| 호출로 셈 | 주인님이 정해진 채널에서 AI를 @로 부른 글. 스레드 포함 |
| 여러 AI를 한 번에 부름 | AI마다 1건씩, 기한도 따로 |
| 세지 않음 | AI끼리 부른 것, 다른 사람이 부른 것, @ 없이 이름만 쓴 것, @channel, @here |
| 답이 필요 없는 글 | "답하지 마", "기다려"가 들어 있으면 세지 않음. 그 밖의 @호출은 모두 셈 |
| 기한 안에 다시 부름 | 새로 세지 않고 처음 부른 시각을 유지 |
| 답으로 인정 | 호출 뒤 같은 채널에 그 AI가 쓴 모든 글(스레드 포함). "작업 중"이라는 글도 답으로 셈. 이모지 반응은 제외 |

이 알림판은 **살아 있는지**만 본다. 다른 사람에게 쓴 글도 살아 있다는 증거로 친다. 그래서 살아 있지만 내 질문을 빠뜨린 경우는 잡지 못한다.

감사 인사처럼 애매한 글은 프로그램이 구분하지 못한다. 헛알림이 실제로 나오면 그때 규칙을 더한다.

### 답장 기한

2026-12-26에 주인님이 모두 5분으로 줄였다. 아래 근거는 처음 정할 때 잰 값이며, 5분을 넘는 답이 있어 헛알림이 나올 수 있다.

| AI | 기한 | 근거 |
|---|---|---|
| 인스팅트 | 5분 | 보통 1분 안이지만, 검색이나 위임이 필요하면 수 분 걸림 |
| 피클이 | 5분 | 최대 4분 27초, 5분마다 확인 |
| 든든이 | 5분 | 최대 12분 37초라 여유를 더 둠 |
| 클로드 | 5분 | 보통 1분 안이지만, 긴 작업은 연결 프로그램 한도인 15분까지 걸림 |

측정값은 든든이가 채널 기록 100건에서 잰 것이다. @호출만 잰 값이 아니므로, 일주일 써보고 고친다.
인스팅트는 밤에 일부러 답을 미루기도 한다. 그래서 인스팅트만 한국 시간 23시부터 7시까지 기한을 재지 않는다. 예를 들어 22시 57분에 부르면 3분을 쓰고 멈췄다가, 7시부터 남은 2분을 잰다. 다른 AI는 밤에도 잰다.

### 지켜볼 자동화 2개

| 이름 | 무엇을 신호로 보나 | 주기 | 여유 | 늦음 알림 |
|---|---|---|---|---|
| 클로드 연결 | 맥의 `com.dg.slack-claude-bridge`가 실행 중 | 1분 | 2분 | 3분 넘게 꺼져 있을 때 |
| 리눅스 서버 | 서버 `dg_money/data/published/jobs.json`의 `generated_at` | 5분 | 10분 | 15분 넘게 갱신이 없을 때 |

- 둘 다 맥이 1분마다 직접 확인한다. 감시 대상의 코드는 고치지 않는다.
- 클로드 연결은 **실행 중인지**만 본다. 켜져 있지만 응답하지 않는 경우는 @호출 감시로 잡는다.
- 서버 파일은 5분마다 도는 작업이 갱신한다. 그래서 서버가 꺼진 것과 예약 실행이 멈춘 것을 함께 잡는다.
- 맥에서 서버로 가는 연결만 끊겨도 늦음이 된다. 알림에는 "서버가 꺼졌다"가 아니라 "맥에서 서버 신호를 받지 못했다"고 쓴다.
- 서버 작업 16개의 개별 고장은 `dg_money`가 이미 텔레그램으로 알리므로 여기서 다시 알리지 않는다.

### 상태와 알림

| 상태 | AI | 자동화 |
|---|---|---|
| 살아 있음 | 기다리는 호출이 없거나 기한 안 | 주기 + 여유 시간 안에 신호 옴 |
| 늦음 | 기한 지남 | 주기 + 여유 시간 지남 |
| 멈춤 | 기한의 2배 지남 | 주기 × 2 + 여유 시간 지남 |
| 첫 신호 대기 | 해당 없음 | 등록한 뒤 주기 + 여유 시간 안이고 아직 신호가 없음. 넘으면 늦음으로 알림 |

- 늦어지면 1번, 돌아오면 1번만 알린다. 늦음에서 멈춤으로 바뀔 때는 알리지 않는다.
- 알림은 **주인님 DM과 지켜보는 채널** 두 곳에 보낸다. 채널 글에는 그때의 전체 상태를 함께 적고, 돌아오면 "상태 전환 완료"라고 쓴다.
- 채널 글은 본문(`text`)을 비우고 첨부로만 보낸다. 본문이 있으면 클로드 연결이 새 글로 보고 답한다.
- "살아 있음"은 문제가 발견되지 않았다는 뜻이다. 부르지 않은 AI가 꺼져 있는지는 알 수 없다.

## 4. 만드는 방법

**맥에서 바로 실행한다.** (2026-12-26 결정)

| 방법 | 고르지 않은 이유 |
|---|---|
| Cloudflare Workers + D1 | 맥이 꺼져도 감시할 수 있지만, 새로 배울 것이 있고 맥 안의 클로드 연결을 직접 볼 수 없음 |
| 리눅스 서버 | 서버가 꺼지면 감시도 함께 꺼짐 |
| 맥의 도커 | 도커까지 꺼질 수 있어 멈출 곳이 하나 늘고, 서버 접속 키를 컨테이너에 넣어야 함 |

**받아들인 한계:** 맥이 꺼지거나 잠들면 감시와 알림이 모두 멈춘다. 이를 대신 알려주는 곳은 없다. 불편하면 그때 옮긴다.

**쓰는 것:** TypeScript, Node 26, Node에 들어 있는 SQLite와 테스트 도구, 슬랙 공식 패키지 2개(`@slack/socket-mode`, `@slack/web-api`). 개발용으로 `typescript`와 `@types/node`. 화면은 HTML 한 장이며 React는 쓰지 않는다.

**맥에 남는 것:** 이 폴더와 `~/Library/LaunchAgents/com.dg.ai-alive-board.plist` 하나. 패키지는 폴더 안의 `node_modules`에만 둔다.

## 5. 구조

```mermaid
flowchart LR
  P[맥의 알림판 프로그램] -->|먼저 접속해 새 글 받기| S[슬랙 채널]
  P -->|1분마다 실행 확인| B[클로드 연결]
  P -->|1분마다 SSH로 읽기| L[리눅스 서버 상태 파일]
  P <--> D[(SQLite 파일)]
  P -->|늦음, 돌아옴| M[주인님 DM과 채널]
  W[맥의 브라우저] -->|localhost| P
```

프로그램 하나가 슬랙 접속, 1분마다 확인, 화면을 모두 맡는다. 화면은 `127.0.0.1`에만 열어 다른 기기에서 접속할 수 없으므로 비밀번호를 두지 않는다.

| 주소 | 하는 일 |
|---|---|
| `http://localhost:8787/` | 알림판 |
| `http://localhost:8787/demo` | 가짜 데이터 화면. 캡처해서 레퍼런스 글에 넣음 |

```text
src/index.ts    시작, 1분마다 확인
src/web.ts      화면 주소. 이 맥에서 온 요청만 받음
src/monitor.ts  확인한 결과로 늦음과 돌아옴을 알리기
src/state.ts    상태 판정. 시간을 인자로 받는 순수 함수
src/slack.ts    글 받기와 해석, 놓친 글 읽기, DM과 채널에 알리기
src/probes.ts   클로드 연결과 서버 확인
src/db.ts       데이터베이스 읽고 쓰기
src/page.ts     화면. 모양은 src/page.css
src/demo.ts     데모. 실제 판정 코드에 가짜 시간과 가짜 글을 넣음
test/           위 파일별 테스트
schema.sql      테이블
launchd/        자동 실행 파일
slack-manifest.json   슬랙 앱 설정
```

### 데이터베이스

시각은 모두 Unix 초(UTC)로 저장하고, 화면에서만 한국 시간으로 바꾼다.

```sql
CREATE TABLE agents (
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
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  probe TEXT NOT NULL UNIQUE,   -- 확인 방법: bridge 또는 server
  period_sec INTEGER NOT NULL CHECK (period_sec > 0),
  grace_sec INTEGER NOT NULL CHECK (grace_sec >= 0),
  created_at INTEGER NOT NULL,  -- 첫 신호 전에는 이 시각부터 기한을 잼
  last_ping_at INTEGER,
  alerted_at INTEGER
);
CREATE TABLE alerts (
  id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE TABLE meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_check_at INTEGER,         -- 마지막으로 확인을 마친 시각
  last_sync_at INTEGER NOT NULL  -- 이때까지의 슬랙 글은 빠짐없이 읽음
);
```

**슬랙 글 본문은 저장하지 않는다.** 받은 순간 메모리에서 @호출과 제외 문구만 확인하고 버린다. 로그에도 남기지 않는다. 누가 언제 썼는지만 저장한다.

### 놓치기 쉬운 것

- **슬랙 접속:** Socket Mode를 쓴다. 맥이 슬랙에 먼저 접속하므로 외부에 주소를 열지 않는다. ([문서](https://docs.slack.dev/apis/events-api/using-socket-mode/))
- **받았다는 응답:** 저장을 끝낸 뒤 슬랙에 응답한다. 먼저 응답하고 저장에 실패하면 호출을 놓친다.
- **맥이 잠들었다 깼을 때:** 마지막 확인이 3분 넘게 지났으면 잠든 것으로 본다. **놓친 글을 먼저 읽고 나서** AI를 판정한다. 자동화는 깨어난 시각부터 기한을 다시 잰다.
- **놓친 글 읽기:** 프로그램을 켤 때, 깨어날 때, 슬랙에 다시 접속할 때 한다. 채널 기록에는 스레드 답글이 들어 있지 않으므로 최근 7일 글의 스레드도 따로 확인한다. 읽기에 실패하면 AI 판정을 미루고 다음 1분에 다시 시도한다.
- **중복:** 같은 글을 두 번 받아도 결과가 같아야 한다. 호출 시각이 `last_message_at`보다 앞이면 이미 답한 것으로 본다.
- **시각의 기준:** 호출과 답의 시각은 받은 때가 아니라 슬랙 글의 `ts`를 쓴다.
- **순서 뒤바뀜:** 답을 처리할 때 `last_call_at`이 답보다 뒤면, 그 호출을 새로 기다리는 호출로 둔다.
- **AI 구분:** 봇 글에는 `user`가 없을 수 있어 `bot_id`도 확인한다. 글 수정과 삭제 이벤트는 무시한다.
- **알림 실패:** DM 전송이 성공한 뒤에 `alerted_at`을 적는다. 실패하면 다음 1분에 다시 보낸다. 돌아옴 알림이 실패해도 상태는 정상으로 돌린다. 채널 글은 실패해도 다시 보내지 않는다.
- **서버 확인:** SSH에 시간 제한을 둔다. 서버가 응답하지 않아도 다른 확인이 멈추면 안 된다.
- **화면 출력:** 이름을 포함한 모든 값을 이스케이프한다.

## 6. 화면

```text
생존 알림판                     마지막 확인 14:32

AI
  클로드     기다리는 호출 없음          살아 있음
  든든이     14:10에 부름, 22분째        늦음

자동화
  클로드 연결   마지막 신호 14:32        살아 있음
  리눅스 서버   마지막 신호 14:30        살아 있음

최근 알림
  14:31 [든든이] 14:10 호출에 20분 넘게 답이 없습니다.
```

마지막 확인이 3분 넘게 지났으면 화면 위에 "감시가 멈췄을 수 있습니다"를 보여준다. 프로그램 자체가 꺼지면 화면도 열리지 않는다.

## 7. 깃

**규칙**
- 저장소는 **비공개**로 시작한다. 공개는 6단계에서 비밀값을 확인한 뒤 주인님이 정한다.
- `main`은 맥에서 실제로 도는 것, `develop`은 합치는 곳, `feature/번호-이름`은 작업하는 곳이다.
- 할 일(이슈) 하나에 브랜치 하나, PR 하나. `main`에 직접 push하지 않는다.
- 커밋은 `[feat] 상태 판정 추가`처럼 쓴다. 종류는 feat, fix, refactor, docs, test, chore, ci.
- `~/work/ai-alive-board`는 늘 `main`에 둔다. 자동 실행이 이 폴더를 쓰므로 작업은 오르카 작업 공간에서 한다.
- PR 전에 `npm test`와 `npx tsc --noEmit`을 통과한다.

**커밋하면 안 되는 것:** 토큰, 데이터베이스 파일, 실제 슬랙 ID가 든 등록 파일

`.gitignore`
```text
node_modules/
.env
data/
seed.local.sql
progress.html
prototype.html
.DS_Store
```

**저장소 만들기** (클로드가 실행)
```bash
cd ~/work/ai-alive-board
git init -b main
# 위 .gitignore를 먼저 만든 뒤
git add PROJECT.md .gitignore
git commit -m "[docs] 프로젝트 시작 문서 추가"
gh repo create ai-alive-board --private --source . --push
git branch develop && git push -u origin develop
```

**할 일과 마감 만들기** (아래를 꺼내 한 번만 실행. 두 번 실행하면 중복된다)
```bash
awk '/^```bash setup-issues/{f=1;next} /^```$/{f=0} f' PROJECT.md > /tmp/setup-issues.sh
bash /tmp/setup-issues.sh
```

```bash setup-issues
set -euo pipefail
gh label create "확인" --description "주인님 확인이 필요한 단계" --color 1f7a4d
stage() { # 이름 마감일
  gh api "repos/{owner}/{repo}/milestones" -f title="$1" -f due_on="$2T12:00:00Z" --silent
}
todo() { # 단계 제목 완료기준
  gh issue create --milestone "$1" --title "$2" --body "완료 기준: $3"
}
gate() { # 단계 볼것
  gh issue create --milestone "$1" --label "확인" --title "[확인] $1" --body "주인님이 보고 직접 닫습니다. 볼 것: $2"
}
stage "1 기획" 2026-12-29
stage "2 깃" 2026-12-30
stage "3 개발" 2027-01-05
stage "4 자동 실행" 2027-01-06
stage "5 확인" 2027-01-09
stage "6 공개" 2027-01-10
todo "1 기획" "첫 버전 범위 확정" "PROJECT.md 11번이 모두 정해짐"
gate "1 기획" "프로토타입과 3번 규칙"
todo "2 깃" "저장소, 브랜치, 오르카 등록" "develop 브랜치가 있고 오르카에서 보임"
todo "2 깃" "진행 대시보드 만들기" "npm run progress로 단계와 할 일이 보임"
gate "2 깃" "진행 대시보드"
todo "3 개발" "프로젝트 뼈대와 자동 검사" "로컬에서 첫 화면이 열리고 PR마다 테스트가 돎"
todo "3 개발" "상태 판정" "3번 표의 상태와 경계 시각이 테스트로 확인됨"
todo "3 개발" "슬랙 글 받기" "중복, 순서 뒤바뀜, 놓친 글 읽기 테스트 통과"
todo "3 개발" "클로드 연결과 서버 확인" "둘의 실제 상태가 읽히고, 끊긴 경우가 테스트로 확인됨"
todo "3 개발" "1분마다 확인하고 알리기" "늦음 1번, 돌아옴 1번만 전송되고, 맥이 깨어난 직후 헛알림이 없음"
todo "3 개발" "알림판과 데모 화면" "맥에서만 열리고 데모에는 실제 데이터가 없음"
gate "3 개발" "로컬에서 호출, 늦음, 돌아옴을 직접 해보기"
todo "4 자동 실행" "로그인 때 켜지게 하고 슬랙 연결" "맥을 다시 켜도 저절로 돌고, 실제 호출이 알림판에 보임"
gate "4 자동 실행" "실제 DM 알림 1건"
todo "5 확인" "직접 쓰며 헛알림 기록" "헛알림 횟수와 이유가 적힘"
todo "5 확인" "3명에게 데모 보여주기" "설명 없이 보여주고 막힌 곳을 적음"
gate "5 확인" "헛알림 기록과 3명의 반응"
todo "6 공개" "레퍼런스 글 쓰기" "비밀값과 개인정보가 없는지 확인한 글"
gate "6 공개" "주인님이 글을 직접 올림"
```

## 8. 오르카로 진행하기

```bash
orca repo add --path ~/work/ai-alive-board
# 할 일 하나를 시작할 때. 번호와 이름만 바꾼다
orca worktree create --repo name:ai-alive-board --name state --issue 7 \
  --branch feature/7-state --base-branch develop --agent claude --activate
```

한 작업의 순서: 이슈 고르기 → 작업 공간 만들기 → 실패하는 테스트 → 구현 → PR → 클로드가 합치기 → 이슈 닫기

`develop`에 합친 이슈는 자동으로 닫히지 않으므로 직접 닫는다.
처음에는 한 번에 하나씩 한다. 동시에 하는 것은 "상태 판정"이 합쳐진 뒤에 시작한다.

## 9. 일정과 진행 대시보드

| 단계 | 마감 | 주인님이 직접 하는 일 | 끝났다는 증거 |
|---|---|---|---|
| 1 기획 | 12/29 | 11번 결정 (끝남) | 승인 |
| 2 깃 | 12/30 | 진행 대시보드 확인 | 진행 대시보드가 보임 |
| 3 개발 | 1/5 | 호출, 늦음, 돌아옴을 직접 해보기 | 로컬에서 늦음 알림 확인 |
| 4 자동 실행 | 1/6 | 슬랙 앱 만들기, 안내문 올리기, 비밀값 입력 | 실제 DM 1건 |
| 5 확인 | 1/9 | 매일 쓰기, 3명에게 보여주기 | 헛알림 기록 |
| 6 공개 | 1/10 | 글 올리기 | 공개 주소 |

일주일 헛알림 기준은 1/6에 켜면 **1/13에** 최종 확인할 수 있다. 1/10 공개 글에는 그때까지의 결과만 적는다.

**진행 대시보드**
- 기준은 깃허브 이슈 하나로 한다. 날짜와 할 일을 다른 곳에 따로 적지 않는다.
- `npm run progress`가 이슈를 읽어 `~/work/progress/`에 화면을 만들고 연다. 모든 프로젝트가 함께 쓰는 `progress-board` 스킬이며 이 맥에만 있다.
- 단계, 할 일, 마감일, 지난 마감, 주인님 확인 여부를 보여준다.
- 확인 버튼은 해당 `[확인]` 이슈를 연다. **주인님이 그 이슈를 닫으면** 그 단계가 끝난다.
- 클로드는 `[확인]` 이슈를 닫지 않는다.

## 10. 자동 실행과 슬랙

**비밀값** (채팅과 문서에 적지 않는다. 주인님이 `.env`에 직접 적고 `chmod 600 .env`로 본인만 읽게 한다)

| 이름 | 무엇 |
|---|---|
| `SLACK_APP_TOKEN` | Socket Mode 접속용 앱 토큰. 권한은 `connections:write` |
| `SLACK_BOT_TOKEN` | 글을 읽고 알림을 보낼 봇 토큰 |
| `OWNER_SLACK_ID` | 주인님 슬랙 ID |
| `SLACK_CHANNEL_ID` | 지켜볼 채널 하나 |

**슬랙 앱:** 기존 클로드 연결 앱을 쓰지 말고 `slack-manifest.json`으로 새로 만든다. 지켜볼 채널이 공개 채널이라 공개 채널 권한만 넣었다. 봇 권한은 `chat:write`와, 공개 채널이면 `channels:history`, 비공개 채널이면 `groups:history`. 이벤트는 각각 `message.channels`, `message.groups`. 앱을 채널에 초대해야 글을 받는다.

**초대하는 순서:** 이 앱은 채널의 모든 글을 받는다. 클로드가 안내문을 쓰고, 주인님이 채널에 먼저 올린 뒤 앱을 초대한다.

**켜고 끄기** (클로드가 실행)
```bash
npm ci
mkdir -p data   # 로그가 data/board.log에 쌓임
cp launchd/com.dg.ai-alive-board.plist ~/Library/LaunchAgents/
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.dg.ai-alive-board.plist   # 켜기
launchctl kickstart -k gui/$(id -u)/com.dg.ai-alive-board                             # 새 코드로 다시 켜기
launchctl bootout gui/$(id -u)/com.dg.ai-alive-board                                  # 끄기
```

**되돌리기:** 문제가 된 PR을 `git revert`로 되돌리는 PR을 합치고 다시 켠다. 알림이 쏟아지면 먼저 `bootout`으로 끈다.

**지우기:** `bootout`으로 끄고 plist 파일과 이 폴더를 지운다. 슬랙 앱도 삭제한다.

## 11. 정한 것 (2026-12-26 주인님 승인)

1. **직접 하는 범위:** 확인만 한다. 나머지는 0번의 "클로드에게"를 따른다.
2. **만드는 방법:** 맥에서 바로 실행한다. 도커와 Cloudflare는 쓰지 않는다.
3. **지켜볼 자동화:** 클로드 연결과 리눅스 서버 전체, 2개.
4. **3번 규칙과 답장 기한:** 규칙은 그대로 시작하고 일주일 뒤 고친다. 기한은 같은 날 모두 5분으로 줄였다.
5. **채널 읽기 권한:** 승인. 채널 사람들에게 먼저 알린 뒤 연결한다.

"레퍼런스"는 **공개 포트폴리오 글**로 이해하고 적었다. 다르면 알려준다.

## 12. 프로토타입

동작만 보여주는 가짜 화면이다. AI를 부르고 시간을 넘기면 늦음과 멈춤으로 바뀐다. 실제 코드로 이어 쓰지 않는다.
보는 방법은 0번에 있다.

```html prototype
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>생존 알림판 프로토타입</title>
<style>
:root{--bg:#f4f5f2;--card:#fff;--ink:#1d211e;--sub:#5d655f;--line:#d9ddd6;--ok:#1f7a4d;--late:#9a5b00;--dead:#b3261e;--idle:#5d655f}
@media(prefers-color-scheme:dark){:root{--bg:#151816;--card:#1e2320;--ink:#eceee9;--sub:#a4ada6;--line:#343b36;--ok:#63c993;--late:#eab04f;--dead:#ff8a80;--idle:#a4ada6}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 -apple-system,"Apple SD Gothic Neo",sans-serif}
main{max-width:860px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:22px;margin:0}h2{font-size:17px;margin:28px 0 8px}
p{margin:4px 0;color:var(--sub)}
button{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px;cursor:pointer}
button:focus-visible{outline:3px solid var(--ok);outline-offset:2px}
button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
button:disabled{opacity:.45;cursor:default}
.row{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.list{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.item{display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:center;padding:14px 16px;border-top:1px solid var(--line)}
.item:first-child{border-top:0}
.item small{color:var(--sub);grid-column:1}
.st{font-weight:700;grid-row:1/3;grid-column:2;white-space:nowrap}
.alive{color:var(--ok)}.late{color:var(--late)}.stopped{color:var(--dead)}.new{color:var(--idle)}
.steps{display:flex;flex-wrap:wrap;gap:6px;padding:0;margin:16px 0;list-style:none}
.steps li{border:1px solid var(--line);border-radius:8px;padding:4px 10px;color:var(--sub)}
.steps .done{color:var(--ok)}.steps .now{background:var(--ink);color:var(--bg);font-weight:700}
[hidden]{display:none!important}
</style>
<main>
<h1>생존 알림판</h1>
<p>프로토타입입니다. 시간은 모두 가짜이고 새로고침하면 처음으로 돌아갑니다.</p>
<div class="row">
<button id="tab-board" aria-pressed="true">알림판</button>
<button id="tab-plan" aria-pressed="false">진행 대시보드</button>
</div>

<section id="board">
<p id="clock" aria-live="polite"></p>
<div class="row">
<button data-min="1">1분 지나기</button><button data-min="5">5분 지나기</button><button data-min="60">1시간 지나기</button>
</div>
<h2>AI</h2><div class="list" id="agents"></div>
<div class="row" id="agent-actions"></div>
<h2>자동화</h2><div class="list" id="jobs"></div>
<div class="row" id="job-actions"></div>
<h2>주인님께 간 알림</h2><div class="list" id="alerts" aria-live="polite"></div>
</section>

<section id="plan" hidden>
<p>목표일 1/10</p>
<ol class="steps" id="steps"></ol>
<h2 id="stage-title"></h2><div class="list" id="tasks"></div>
<div class="row"><button id="approve">확인했음, 다음 단계로</button></div>
<p id="approve-help"></p>
</section>
</main>
<script>
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=text??'';return n};
let now=9*60;
const hm=m=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const agents=[['클로드',16],['든든이',20],['인스팅트',15],['피클이',10]].map(([name,limit])=>({name,limit,openCall:null,alerted:false}));
const jobs=[{name:'아침 뉴스 수집',period:60,grace:10,created:now-20,last:now-20,alerted:false},{name:'백업',period:1440,grace:60,created:now,last:null,alerted:false}];
const alerts=[];
const LABEL={alive:'살아 있음',late:'늦음',stopped:'멈춤',new:'첫 신호 대기'};
// 기한이 지나면 늦음, 기한의 2배가 지나면 멈춤
const agentState=a=>a.openCall===null||now-a.openCall<=a.limit?'alive':now-a.openCall<=a.limit*2?'late':'stopped';
const jobState=j=>{const d=now-(j.last??j.created);return d<=j.period+j.grace?(j.last===null?'new':'alive'):d<=j.period*2+j.grace?'late':'stopped'};
const isBad=s=>s==='late'||s==='stopped';
function check(){
  for(const a of agents)if(isBad(agentState(a))&&!a.alerted){a.alerted=true;alerts.unshift(`${hm(now)} [${a.name}] ${hm(a.openCall)} 호출에 ${a.limit}분 넘게 답이 없습니다.`)}
  for(const j of jobs)if(isBad(jobState(j))&&!j.alerted){j.alerted=true;alerts.unshift(`${hm(now)} [${j.name}] 제시간에 돌지 않았습니다.`)}
}
function row(name,detail,state){const d=el('div','item');d.append(el('strong','',name),el('small','',detail),el('span','st '+state,LABEL[state]));return d}
function btn(text,fn){const b=el('button','',text);b.onclick=()=>{fn();check();draw()};return b}
function draw(){
  $('clock').textContent=`지금 시각 ${hm(now)}`;
  $('agents').replaceChildren(...agents.map(a=>row(a.name,a.openCall===null?`답장 기한 ${a.limit}분 · 기다리는 호출 없음`:`답장 기한 ${a.limit}분 · ${hm(a.openCall)}에 부름, ${now-a.openCall}분째`,agentState(a))));
  $('agent-actions').replaceChildren(...agents.map(a=>a.openCall===null
    ?btn(`@${a.name} 부르기`,()=>{a.openCall=now})
    :btn(`${a.name} 답장 옴`,()=>{if(a.alerted)alerts.unshift(`${hm(now)} [${a.name}] 돌아왔습니다. ${now-a.openCall}분 걸렸습니다.`);a.openCall=null;a.alerted=false})));
  $('jobs').replaceChildren(...jobs.map(j=>row(j.name,`${j.period}분마다 · 여유 ${j.grace}분 · 마지막 신호 ${j.last===null?'없음':hm(j.last)}`,jobState(j))));
  $('job-actions').replaceChildren(...jobs.map(j=>btn(`${j.name} 신호 보내기`,()=>{if(j.alerted)alerts.unshift(`${hm(now)} [${j.name}] 다시 돌기 시작했습니다.`);j.last=now;j.alerted=false})));
  $('alerts').replaceChildren(...(alerts.length?alerts:['아직 없습니다. AI를 부르고 시간을 넘겨 보세요.']).map(t=>el('div','item',t)));
}
document.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{for(let i=0;i<+b.dataset.min;i++){now++;check()}draw()});

const stages=[
 ['기획','12/29',['첫 버전 범위 확정','호출 기준과 답장 기한 확정']],
 ['깃','12/30',['저장소와 할 일 만들기','오르카에 등록']],
 ['개발','1/5',['상태 판정','슬랙 받기','신호 받기','알림 보내기','화면']],
 ['자동 실행','1/6',['로그인 때 켜지게 하기','슬랙 연결']],
 ['확인','1/9',['직접 써보기','3명에게 보여주기']],
 ['공개','1/10',['레퍼런스 글']]
];
let stage=0;const done=new Set();
function taskRow(t){
  const d=el('div','item'),ok=done.has(t),b=el('button','',ok?'완료':'할 일');
  b.setAttribute('aria-pressed',ok);b.setAttribute('aria-label',`${t}: ${b.textContent}`);
  b.onclick=()=>{ok?done.delete(t):done.add(t);drawPlan()};
  d.append(el('strong','',t),b);return d;
}
function drawPlan(){
  $('steps').replaceChildren(...stages.map(([n],i)=>el('li',i<stage?'done':i===stage?'now':'',i<stage?`${n} 완료`:n)));
  const over=stage===stages.length;
  $('approve').hidden=over;
  if(over){$('stage-title').textContent='한 사이클 완주';$('tasks').hidden=true;$('approve-help').textContent='';return}
  const [name,due,tasks]=stages[stage];
  $('stage-title').textContent=`${name} · 마감 ${due}`;
  $('tasks').replaceChildren(...tasks.map(taskRow));
  const left=tasks.filter(t=>!done.has(t)).length;
  $('approve').disabled=left>0;
  $('approve-help').textContent=left?`할 일 ${left}개가 끝나면 누를 수 있습니다.`:'결과를 보셨으면 눌러 주세요.';
}
$('approve').onclick=()=>{stage++;drawPlan()};
for(const t of ['board','plan'])$('tab-'+t).onclick=()=>{for(const x of ['board','plan']){$(x).hidden=x!==t;$('tab-'+x).setAttribute('aria-pressed',x===t)}};
draw();drawPlan();
</script>
</html>
```

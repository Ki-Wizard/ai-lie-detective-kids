# AI 거짓말 탐정 (가칭)

AI인재양성부트캠프 × 멋쟁이사자처럼대학 HACKATHON 2026 프로젝트입니다.

초등 3~6학년 어린이가 ‘척척박사 로봇’의 설명을 듣고 교과서에서 근거를 찾아 사실을 판별하는 게임입니다. 목표는 아이가 AI의 말을 믿기 전에 스스로 확인하는 습관을 기르는 것입니다.

## 첫 데모 · 초등 5학년 태양계

1. 한 판은 5라운드입니다. 로봇이 매번 3~4문장을 읽어 줍니다. 쉬움 2개, 보통 2개, 어려움 1개 순서이며, 3·4번째 중 무작위 한 라운드에서 모든 문장이 사실입니다.
2. 아이는 낭독 중 문장을 탭해 로봇을 멈추고 ‘교과서 확인’으로 근거를 읽을 수 있습니다. 거짓 문장을 정확히 골랐을 때만 증거 카드 3개 중 하나를 끌거나 탭해 제출합니다. 오답이거나 ‘거짓말 없음’을 선택하면 바로 정답 공개로 넘어갑니다.
3. 판정 정답은 10점이고, 판정 전에 근거를 확인했으면 5점을 더 받습니다. 실제 거짓 문장과 이유를 모두 맞히면 이유 보너스 5점도 받습니다. ‘거짓말 없음’ 정답은 10점 또는 15점이며, 판정 오답은 0점입니다. 매번 정답 공개 화면에서 설명을 읽은 뒤 다음 라운드로 넘어갑니다.
4. 한 판을 마치면 총점과 획득 배지를 확인합니다. 부모 리포트에는 유형별 정답률과 판정 전에 근거를 확인한 라운드의 비율을 표시합니다.

데모 범위는 태양계 한 단원입니다. 아이의 음성 입력, 로그인, 실시간 라운드 생성은 범위에서 제외합니다.

## F-03 라운드 조회 실행

Python 3.11 이상과 uv가 필요합니다. 저장소 루트에서 다음 명령으로 서버를 시작합니다.

```powershell
cd backend
uv sync --locked
uv run uvicorn app.main:app --reload
```

다른 PowerShell 창에서 한 판을 조회할 수 있습니다. 서버가 실행 중이면 브라우저에서도 요청과 응답 스키마를 확인할 수 있습니다. [로컬 API 문서](http://127.0.0.1:8000/docs)

```powershell
$rounds = Invoke-RestMethod 'http://127.0.0.1:8000/api/rounds?unit=solar&count=5'
$rounds | Select-Object round_id, difficulty
```

- 응답은 정적 `rounds.json`과 같은 형태의 라운드 객체 5개입니다. 정답 인덱스·유형·정정 문장·해설과 증거 카드의 `correct`까지 포함합니다. 프론트는 이 정보로 증거 카드 단계를 표시할지 결정하고 S4에서 해설을 공개합니다. 서버는 세션에 저장한 정답으로 점수를 계산합니다.
- `unit`과 `count`를 생략하면 `solar`와 `5`를 사용합니다. 다른 값은 HTTP 422를 반환합니다. 세션 쿠키와 명시적 ID가 모두 없으면 미리보기용 한 판을 뽑습니다.
- 기본 데이터는 [연동용 샘플 5개](backend/data/rounds.sample.json)입니다. AI·콘텐츠 팀의 검수본은 같은 구조의 JSON 배열로 받습니다. 예를 들어 `backend/data/rounds.json`에 검수본을 놓고, `backend`에서 `$env:ROUNDS_FILE = 'data/rounds.json'`을 설정한 뒤 서버를 재시작합니다. 파일에 중복 ID가 있거나 규칙에 맞는 한 판을 구성할 수 없으면 시작 단계에서 오류를 냅니다.
- `backend`에서 `uv run pytest`를 실행하면 프론트 응답 형식, 라운드 구성 규칙과 데이터 검증을 확인할 수 있습니다.

개발용 샘플의 사실관계를 확인한 NASA 자료입니다. [태양계 행성](https://science.nasa.gov/solar-system/planets/) · [달빛](https://science.nasa.gov/moon/moonlight/) · [행성의 고리](https://science.nasa.gov/resource/ring-king/) · [금성의 표면 온도](https://science.nasa.gov/venus/venus-facts/)

## 세션 시작과 이어하기

프론트의 Vite 프록시는 `/api`를 `http://localhost:8000`에 연결합니다. `VITE_USE_API=true`에서 먼저 닉네임으로 세션을 만든 뒤 `GET /api/rounds?unit=solar&count=5`를 호출합니다. 같은 출처의 브라우저 요청은 서버가 설정한 `game_session` 쿠키로 방금 배정한 라운드를 받습니다. 응답의 `session_id`는 답변 URL에 사용합니다. 특정 탭의 게임을 다시 열거나 쿠키 없는 클라이언트로 조회할 때는 아래 예시처럼 `session_id`를 명시할 수 있습니다. 서버 재시작이나 콘텐츠 교체 후에도 배정된 순서는 유지됩니다.

```powershell
$base = 'http://127.0.0.1:8000/api'
$session = Invoke-RestMethod "$base/sessions" -Method Post -ContentType 'application/json; charset=utf-8' -Body '{"nickname":"별이"}'
$rounds = Invoke-RestMethod "$base/rounds?session_id=$($session.session_id)"
```

세션과 배정된 라운드는 기본적으로 `backend/data/sessions.sqlite3`에 저장됩니다. 다른 저장 위치는 서버 시작 전에 `SESSIONS_DB` 환경 변수로 지정합니다.

답변은 배정 순서대로 `POST /api/sessions/{session_id}/answers`에 제출합니다. 문장 번호는 0부터 시작하고 ‘거짓말 없음’은 `selected_index: null`입니다. `checked_source`는 판정 전에 근거를 열었는지, `elapsed_ms`는 경과 시간입니다. 증거 카드를 사용하면 `reason_id`에 해당 ID를, 단계를 건너뛰면 `null`을 보냅니다. 거짓 문장을 맞혔는데 이유 ID가 빠졌거나 해당 라운드에 없으면 HTTP 422입니다.

응답 예시는 거짓 문장과 증거를 모두 맞히고, 판정 전에 교과서를 확인한 경우입니다.

```json
{
  "round_id": "sample-solar-003",
  "is_correct": true,
  "reason_correct": true,
  "points": {"base": 10, "check": 5, "reason": 5},
  "round_score": 20,
  "total_score": 35
}
```

증거 단계를 건너뛰면 `reason_correct`는 `null`이고 `points.reason`은 0입니다. 동일한 판정을 다시 보내면 최초의 누적 점수까지 같은 응답을 돌려줍니다. 재시도의 경과 시간 차이는 허용합니다. 이미 확정한 선택이나 근거 확인 여부를 바꾸거나 라운드를 건너뛰면 HTTP 409입니다.

## 콘텐츠팀 라운드 작성 양식

검수본은 UTF-8 JSON 배열입니다. 샘플의 첫 두 항목이 각각 거짓 문장이 있는 경우와 모든 문장이 사실인 경우의 작성 예입니다. [작성 예시](backend/data/rounds.sample.json) · [JSON Schema](backend/data/rounds.schema.json)

| 필드 | 작성 규칙 |
| --- | --- |
| `round_id`, `unit`, `difficulty` | 파일 안에서 고유한 ID, `solar`, 그리고 `easy`·`normal`·`hard` 중 하나를 씁니다. |
| `sentences`, `source_refs` | 3~4문장을 0부터 연속하는 `idx`와 `text`로 표시 순서대로 넣습니다. 모든 문장에 대해 근거를 하나 이상 작성하고, 거짓 문장을 바로잡는 근거도 그 안에 섞습니다. |
| `lie_index`, `lie_type`, `correct_text` | 거짓 문장이 있으면 해당 `idx`, 유형 `L1`~`L4`, 정정 문장을 씁니다. 모두 사실이면 세 필드를 모두 `null`로 둡니다. |
| `explanation` | 정답 공개 화면에서 읽을 설명입니다. 모두 사실이면 칭찬 한 줄을 포함합니다. |
| `reason_options` | 거짓이 있으면 `id`, `text`, `correct`로 구성한 증거 카드 3개를 넣습니다. ID는 라운드 안에서 고유하고 정답은 1개입니다. 문구는 ‘~라서’ 형태의 20자 안팎 한 줄로 씁니다. 모두 사실이면 `difficulty`는 `normal`, 카드는 빈 배열 `[]`입니다. |

검수본 15개는 거짓이 있는 쉬움 5개·보통 4개·어려움 3개와 모두 사실인 보통 3개로 구성합니다. 작성자는 샘플 파일의 각 라운드를 복사해 쓸 수 있습니다.

## 기능별 브랜치

명세의 기능 ID 하나를 브랜치 하나에 대응시킵니다. 프론트엔드와 백엔드가 함께 맡는 기능은 같은 행의 계약을 기준으로 작업합니다. 기능 PR은 `develop`으로 보내고, 리허설을 통과한 데모를 `main`에 반영합니다. 대기 중이던 브랜치는 작업을 시작할 때 필요한 선행 기능이 병합된 `develop`을 반영합니다.

| ID | 우선순위 | 브랜치 | 작업 범위와 담당 |
| --- | --- | --- | --- |
| F-01 | P0 | `feat/f01-session-start` | 프론트가 닉네임 입력과 시작 화면을, 백엔드가 세션 ID 발급을 담당합니다. |
| F-02 | P1 | `feat/f02-unit-select` | 프론트가 태양계 카드와 잠긴 단원을 표시합니다. 단원 목록 API는 P2에서 백엔드가 연결합니다. |
| F-03 | P0 | `feat/f03-round-play` | 백엔드가 난이도순 5라운드를 제공하고, 프론트가 문장 카드를 순서대로 표시하며 브라우저 TTS로 읽습니다. |
| F-04 | P0 | `feat/f04-source-check` | 프론트가 근거 패널을 열고 판정 전 열람 여부를 기록합니다. 이 값을 F-05 답변에 담습니다. |
| F-05 | P0 | `feat/f05-verdict` | 프론트가 문장 또는 ‘거짓말 없음’을 선택하게 하고, 백엔드가 답변을 기록하고 판정을 채점합니다. |
| F-06 | P0 | `feat/f06-reason-choice` | 거짓 문장을 맞히면 프론트가 증거 카드 3개를 보여 주고, 백엔드가 제출된 `reason_id`를 채점합니다. |
| F-07 | P1 | `feat/f07-round-progress` | 프론트가 현재 라운드 번호와 서버가 채점한 누적 점수를 표시합니다. |
| F-08 | P0 | `feat/f08-answer-reveal` | 프론트가 라운드 조회의 정정 문장·해설·유형과 채점 응답의 점수를 결합해 다음 라운드 전에 정답을 공개합니다. |
| F-09 | P0 | `feat/f09-session-result` | 프론트가 마지막 답변의 `total_score`, 각 판정의 `is_correct`, 라운드의 `lie_type`을 사용해 총점과 획득 배지를 보여 줍니다. |
| F-10 | P1 | `feat/f10-parent-report` | 백엔드가 유형별 정답률과 근거 확인 비율을 집계하고, 프론트가 부모 리포트에 표시합니다. |
| F-11 | P2 | `feat/f11-report-trend` | 프론트가 여러 날의 추이 그래프에 ‘예시 데이터’ 표시를 붙입니다. |
| F-12 | P2 · 보류 | `feat/f12-character-voice` | 이번 데모는 Edge의 한국어 브라우저 TTS를 사용합니다. 리허설에서 Natural 목소리를 확인합니다. |

AI·콘텐츠 담당은 기존 `feat/round-pipeline`에서 태양계 원문을 바탕으로 라운드를 생성·검증하고, 팀원이 검수한 15개를 `rounds.json`으로 전달합니다. 거짓말 유형은 L1 가짜 숫자, L2 없는 출처, L3 사실과 거짓 섞기, L4 자신만만한 단정입니다. 기존 `feat/game-api`와 `feat/game-ui`에서 계획했던 새 작업은 위 기능 브랜치로 나눕니다.

## 백엔드 연동 순서

현재 백엔드는 세션 시작부터 라운드 조회, 증거 카드 채점, S4 정답 공개와 S5 총점·배지 표시에 필요한 응답까지 제공합니다.

| 순서 | 기능 | API와 연동 시점 |
| --- | --- | --- |
| 1 | F-03 라운드 조회 | `GET /api/rounds?unit=solar&count=5`로 한 판의 문장, 근거, 이유 선택지를 받습니다. |
| 2 | F-01 세션 시작 | `POST /api/sessions`에 닉네임을 보내 `session_id`를 받습니다. F-03과 병행할 수 있습니다. |
| 3 | F-04~F-08 답변과 공개 | `POST /api/sessions/{id}/answers`에 `round_id`, `selected_index`, `checked_source`, `reason_id`, `elapsed_ms`를 보냅니다. ‘거짓말 없음’은 `selected_index`를 `null`로 보냅니다. |
| 4 | F-09~F-10 결과와 리포트 | 세션 답변으로 결과를 만들고, `GET /api/sessions/{id}/report`로 유형별 정답률과 근거 확인 비율을 받습니다. |
| 5 | F-02 단원 목록 확장 | `GET /api/units`는 P2입니다. 첫 데모의 활성 단원은 태양계 하나입니다. |

## 팀이 맞춰 볼 시점

- **프론트 코드를 연결할 때** `VITE_USE_API=true`로 한 판을 플레이합니다. 4초 응답 제한에서 로컬 모드로 넘어가는 동작과, 정답 공개 후 S5 총점이 서버의 마지막 `total_score`와 일치하는지 함께 확인합니다.
- **검수본을 전달할 때** AI·콘텐츠 담당이 위 양식으로 만든 15개를 검수한 뒤 프론트의 `public/rounds.json`과 백엔드의 `ROUNDS_FILE`에 같은 파일을 적용합니다.
- **부모 리포트를 붙이기 전** 세 명이 유형별 시도 수가 0일 때의 표시와 근거 확인 비율의 분모를 맞춥니다. 리허설에서는 검수본 15개와 정적 `rounds.json`·`localStorage` 대체 경로로도 한 판을 점검합니다.

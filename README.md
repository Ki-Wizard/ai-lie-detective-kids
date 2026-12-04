# AI 거짓말 탐정 (가칭)

AI인재양성부트캠프 × 멋쟁이사자처럼대학 HACKATHON 2026 프로젝트입니다.

초등 3~6학년 어린이가 ‘척척박사 로봇’의 설명을 듣고 교과서에서 근거를 찾아 사실을 판별하는 게임입니다. 목표는 아이가 AI의 말을 믿기 전에 스스로 확인하는 습관을 기르는 것입니다.

공개 게임에서는 태양계 15문항 중 5문항을 골라 로그인 없이 플레이합니다. FastAPI가 답변을 채점해 SQLite에 저장하고 부모 리포트를 계산합니다. 도중에 API 연결이 끊기면 그 판의 남은 답변은 브라우저에 저장합니다. [태양계 데모 플레이](https://scnu-ai-lie-detective.thrivingcargo64.chatgpt.site/)

게임 화면과 오프라인용 `rounds.json`은 공유 사이트에서 제공합니다. 온라인으로 플레이할 때는 게임이 별도 주소의 FastAPI를 직접 호출합니다. 다음 링크를 열면 서버가 고른 5문항을 JSON으로 볼 수 있습니다. [공개 라운드 API](https://fastapi-production-51ba0362.up.railway.app/api/rounds)

한 판의 저장 여부는 브라우저 개발자 도구의 네트워크 탭에서 확인할 수 있습니다. 태양계를 선택하면 `POST /api/sessions`가 `session_id`를 반환하고, 각 답변은 같은 세션의 `/answers`로 전송됩니다. 다섯 답변이 모두 `200`을 받으면 브라우저를 닫은 뒤에도 `https://fastapi-production-51ba0362.up.railway.app/api/sessions/{session_id}/report`에서 `answered_rounds`가 `5`인 것을 확인할 수 있습니다.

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
- 서버는 시작할 때 콘텐츠팀의 태양계 15문항을 검증하고, 새 세션에 한 판을 배정합니다. 연동용 샘플 5개로 실행하려면 `backend`에서 `$env:ROUNDS_FILE = 'data/rounds.sample.json'`을 설정하고 서버를 시작합니다. [기본 문항](backend/data/rounds.json) · [연동용 샘플](backend/data/rounds.sample.json)
- 문항은 저학년(1~3학년)과 고학년(4~6학년)으로 나뉩니다. 기존 15문항이 고학년이고, 같은 `source.txt` 근거로 쓴 저학년 15문항은 [rounds.low.json](backend/data/rounds.low.json)에 있습니다. 세션을 만들 때 `{"nickname": "…", "level": "low"}`를 보내면 저학년 문항을 배정하고, `level`을 빼면 고학년입니다. 프론트 오프라인용 사본은 `frontend/public/rounds.low.json`입니다. 저학년 문항도 콘텐츠 담당의 교과서 대조가 필요합니다.
- 단원은 태양계(solar), 동물의 생활(animal), 식물의 한살이(plant), 물의 변신(water), 우리 몸(body) 5개입니다. 새 단원은 `backend/data/source.<unit>.txt`(교과서 근거 문장)와 `rounds.<unit>.<low|high>.json`(`tools/units_content.py`에서 고치고 `cd backend && uv run python ../tools/build_units.py`로 다시 만듦, 수준별 8문항: 쉬움 3, 보통 2, 어려움 2, 전부 사실 1)을 씁니다. 세션을 만들 때 `"unit": "animal"`처럼 보내고, 빼면 태양계입니다. 프론트 오프라인 사본은 `frontend/public/`에 같은 이름으로 있습니다. **새 단원 문항은 초안이라 콘텐츠 담당의 교과서 대조가 필요합니다.**
- `backend`에서 `uv run pytest`를 실행하면 프론트 응답 형식, 라운드 구성 규칙과 데이터 검증을 확인할 수 있습니다.

15문항의 `source_refs`에는 팀원 B의 태양계 원문 40문장에서 가져온 근거를 원문 순서로 담았습니다. [태양계 원문](backend/data/source.txt)

## 세션 시작과 이어하기

프론트의 Vite 프록시는 `/api`를 `http://localhost:8000`에 연결합니다. 백엔드를 실행한 뒤 다른 PowerShell에서 다음 명령으로 서버 연동 모드를 시작합니다.

```powershell
cd frontend
npm ci
$env:VITE_USE_API = 'true'
npm run dev
```

프론트는 세션 생성 응답을 받은 뒤 그 `session_id`로 라운드를 조회하고 답변을 제출합니다. 탭을 여러 개 열어도 각 탭에 배정된 라운드를 받습니다. ID를 생략한 조회에서는 `game_session` 쿠키를 사용합니다. 서버 재시작이나 콘텐츠 교체 후에도 배정된 순서는 유지됩니다.

```powershell
$base = 'http://127.0.0.1:8000/api'
$session = Invoke-RestMethod "$base/sessions" -Method Post -ContentType 'application/json; charset=utf-8' -Body '{"nickname":"별이"}'
$rounds = Invoke-RestMethod "$base/rounds?session_id=$($session.session_id)"
```

세션과 배정된 라운드는 기본적으로 `backend/data/sessions.sqlite3`에 저장됩니다. 다른 저장 위치는 서버 시작 전에 `SESSIONS_DB` 환경 변수로 지정합니다.

프론트와 API를 서로 다른 주소에 배포할 때는 `backend/Dockerfile`을 `backend` 디렉터리에서 빌드합니다. 호스트가 제공하는 `PORT`에서 서버를 실행하고, `/data`에 영구 볼륨을 연결해 배포 후에도 `sessions.sqlite3`를 유지합니다. 서버의 `FRONTEND_ORIGIN`에는 `https://scnu-ai-lie-detective.thrivingcargo64.chatgpt.site`를 설정합니다. 프론트는 `VITE_USE_API=true`와 `VITE_API_ORIGIN`에 설정한 API의 HTTPS 주소로 빌드합니다. 로컬 Vite 프록시를 쓸 때는 `VITE_API_ORIGIN`을 비워 둡니다.

브라우저도 서버가 채점한 답변을 세션별로 기록합니다. 게임 도중 서버 연결이 끊기거나 4초 안에 응답이 오지 않으면 같은 문제와 이전 점수로 이어갑니다. 그 판의 남은 채점과 부모 리포트는 로컬 기록을 사용하고, 새 판은 서버 연결을 다시 시도합니다.

답변은 배정 순서대로 `POST /api/sessions/{session_id}/answers`에 제출합니다. 문장 번호는 0부터 시작하고 ‘거짓말 없음’은 `selected_index: null`입니다. `checked_source`는 판정 전에 근거를 열었는지, `elapsed_ms`는 경과 시간입니다. 증거 카드를 사용하면 `reason_id`에 해당 ID를, 단계를 건너뛰면 `null`을 보냅니다. 거짓 문장을 맞혔는데 이유 ID가 빠졌거나 해당 라운드에 없으면 HTTP 422입니다.

응답 예시는 거짓 문장과 증거를 모두 맞히고, 판정 전에 교과서를 확인한 경우입니다.

```json
{
  "round_id": "sample-solar-008",
  "is_correct": true,
  "reason_correct": true,
  "points": {"base": 10, "check": 5, "reason": 5},
  "round_score": 20,
  "total_score": 35
}
```

증거 단계를 건너뛰면 `reason_correct`는 `null`이고 `points.reason`은 0입니다. 동일한 판정을 다시 보내면 최초의 누적 점수까지 같은 응답을 돌려줍니다. 재시도의 경과 시간 차이는 허용합니다. 이미 확정한 선택이나 근거 확인 여부를 바꾸거나 라운드를 건너뛰면 HTTP 409입니다.

## F-10 부모 리포트

`GET /api/sessions/{session_id}/report`는 그 세션에서 제출을 마친 라운드를 집계합니다. 게임 도중에도 조회할 수 있습니다. 아래는 다섯 라운드를 끝내고 그중 두 번 교과서를 확인한 예시입니다.

```json
{
  "nickname": "별이",
  "total_rounds": 5,
  "answered_rounds": 5,
  "correct_rounds": 4,
  "source_checked_rounds": 2,
  "source_checked_correct_rounds": 1,
  "source_check_rate": 0.4,
  "by_type": {
    "L1": {"attempts": 2, "correct": 1, "accuracy": 0.5},
    "L2": {"attempts": 0, "correct": 0, "accuracy": null},
    "L3": {"attempts": 1, "correct": 1, "accuracy": 1.0},
    "L4": {"attempts": 1, "correct": 1, "accuracy": 1.0}
  }
}
```

- `source_check_rate`는 판정 전에 교과서를 열어 본 횟수를 제출한 라운드 수로 나눕니다. 오답과 ‘거짓말 없음’도 포함합니다. 위 예시의 `0.4`는 화면에서 40%입니다.
- `accuracy`는 해당 유형에서 거짓 문장을 맞힌 횟수를 그 유형의 제출 횟수로 나눕니다. 증거 카드의 정오답은 판정 정답률에 영향을 주지 않습니다. ‘거짓말 없음’은 유형별 집계에서 제외합니다.
- 화면은 `correct_rounds`와 `source_checked_correct_rounds`로 교과서를 확인했을 때와 확인하지 않았을 때의 정답률을 각각 계산합니다.
- 시도 수가 0인 유형의 정답률과 첫 제출 전의 교과서 확인 비율은 `null`입니다. 같은 답변을 재전송해도 시도 횟수는 한 번만 집계합니다. 존재하지 않는 세션은 HTTP 404입니다.

## 콘텐츠팀 라운드 작성 양식

검수본은 UTF-8 JSON 배열입니다. 샘플의 첫 두 항목이 각각 거짓 문장이 있는 경우와 모든 문장이 사실인 경우의 작성 예입니다. [작성 예시](backend/data/rounds.sample.json) · [JSON Schema](backend/data/rounds.schema.json)

| 필드 | 작성 규칙 |
| --- | --- |
| `round_id`, `unit`, `difficulty` | 파일 안에서 고유한 ID, `solar`, 그리고 `easy`·`normal`·`hard` 중 하나를 씁니다. |
| `sentences` | 3~4문장을 0부터 연속하는 `idx`와 `text`로 넣습니다. 원문을 연결할 때는 문장마다 `source_ids`를 하나 이상 붙입니다. 예를 들어 달이 지구의 위성이라고 설명하는 문장의 근거는 `["A07"]`입니다. |
| `source_refs`, `source_ref_ids` | 패널에는 모든 문장의 근거와 정정 근거를 원문 그대로 한 번씩 원문 순서로 넣습니다. 문장 근거와 별도로 정정에 쓰는 원문이 있으면 라운드의 `source_ref_ids`에 ID를 최대 2개 적을 수 있습니다. 샘플의 금성 라운드가 예시입니다. |
| `lie_index`, `lie_type`, `correct_text` | 거짓 문장이 있으면 해당 `idx`, 유형 `L1`~`L4`, 정정 문장을 씁니다. 모두 사실이면 세 필드를 모두 `null`로 둡니다. |
| `explanation` | 정답 공개 때 모든 아이에게 같은 사실 설명을 보여 줍니다. 모두 사실이면 “이번엔 전부 사실이었어.”로 시작합니다. 정오답에 따른 반응은 프론트 대사에서 처리합니다. |
| `reason_options` | 거짓이 있으면 `id`, `text`, `correct`로 구성한 증거 카드 3개를 넣습니다. ID는 라운드 안에서 고유하고 정답은 1개입니다. 문구는 ‘~라서’ 형태의 20자 안팎 한 줄로 씁니다. 모두 사실이면 `difficulty`는 `normal`, 카드는 빈 배열 `[]`입니다. |

서버는 원문 ID가 있는 라운드를 읽을 때 근거의 존재, 패널 문구와 순서, 문장당 45자를 검사합니다. 증거 카드는 ‘라서’로 끝나고 24자 이내이며, 같은 라운드의 카드끼리 길이 차이는 5자 이내입니다. 어려움의 거짓 문장은 세 번째 이후에 둡니다. 원문 ID는 작성용으로만 쓰며, 게임 API는 각 문장의 `idx`, `text`와 패널의 `source_refs`를 제공합니다. ID 없이 패널 문구를 제공하던 기존 파일도 읽을 수 있습니다.

**검수본 15개의 배분은 거짓 라운드 쉬움 6개·보통 3개·어려움 3개와 ‘거짓말 없음’ 보통 3개로 확정했습니다.** 한 판은 이 중에서 쉬움 2개, 보통 2개(‘거짓말 없음’ 1개 포함), 어려움 1개를 무작위로 뽑습니다. 고정 세트 3개를 사용할지는 프론트·콘텐츠 담당과 결정합니다.

문항을 수정할 때는 `backend/data/rounds.json`을 먼저 갱신합니다. `backend`에서 아래 명령으로 개수·난이도·원문 근거를 확인한 뒤 같은 파일을 정적 데모에 복사합니다. `uv run pytest`는 두 파일의 내용이 일치하는지도 검사합니다. 공개 데모에는 프론트엔드를 다시 빌드해 배포합니다.

```powershell
uv run python -m app.check_release data/rounds.json
Copy-Item -LiteralPath data/rounds.json -Destination ../frontend/public/rounds.json
```

## 기능별 브랜치

현재 백엔드 작업은 `feat/backend`, 프론트엔드 작업은 `feat/frontend`에서 진행합니다. 두 브랜치의 PR은 `develop`에 병합하고, 리허설을 통과한 데모를 `main`에 반영합니다. 아래 표에는 초기 브랜치 설계와 기능별 담당 범위를 남겼습니다.

| ID | 우선순위 | 초기 기능 브랜치 | 작업 범위와 담당 |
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

AI·콘텐츠 담당은 태양계 원문을 바탕으로 라운드를 생성·검증하고, 팀원이 검수한 15개를 `rounds.json`으로 전달합니다. 거짓말 유형은 L1 가짜 숫자, L2 없는 출처, L3 사실과 거짓 섞기, L4 자신만만한 단정입니다.

## 백엔드 연동 순서

현재 백엔드는 세션 시작, 라운드 조회, 증거 카드 채점, S4 정답 공개와 S5 총점·배지 표시에 필요한 응답, S6 부모 리포트를 제공합니다.

| 순서 | 기능 | API와 연동 시점 |
| --- | --- | --- |
| 1 | F-01 세션 시작 | `POST /api/sessions`에 닉네임을 보내 `session_id`를 받습니다. |
| 2 | F-03 라운드 조회 | 반환된 ID로 `GET /api/rounds?session_id={id}&unit=solar&count=5`를 호출해 해당 판의 문장, 근거, 이유 선택지를 받습니다. |
| 3 | F-04~F-08 답변과 공개 | `POST /api/sessions/{id}/answers`에 `round_id`, `selected_index`, `checked_source`, `reason_id`, `elapsed_ms`를 보냅니다. ‘거짓말 없음’은 `selected_index`를 `null`로 보냅니다. |
| 4 | F-09~F-10 결과와 리포트 | 세션 답변으로 결과를 만들고, `GET /api/sessions/{id}/report`로 유형별 정답률과 근거 확인 비율을 받습니다. |
| 5 | F-02 단원 목록 확장 | `GET /api/units`는 P2입니다. 첫 데모의 활성 단원은 태양계 하나입니다. |

## 팀이 맞춰 볼 시점

- **프론트 코드를 연결할 때** `VITE_USE_API=true`로 한 판을 플레이합니다. 4초 응답 제한에서 로컬 모드로 넘어가는 동작과, 정답 공개 후 S5 총점이 서버의 마지막 `total_score`와 일치하는지 함께 확인합니다.
- **발표 리허설에서** 콘텐츠 담당은 수치를 실제 교과서와 대조하고, 발표 담당은 데모 노트북의 Edge에서 소수와 백분율 낭독을 확인합니다. 세 판에 걸쳐 문제가 겹치지 않도록 고정 세트를 사용할지는 팀에서 결정합니다.
- **부모 리포트를 붙일 때** 프론트가 `null`을 ‘아직 시도 없음’으로 표시하고 로컬 모드에서도 제출 수를 분모로 쓰는지 맞춰 봅니다. 리허설에서는 검수본 15개와 정적 `rounds.json`·`localStorage` 대체 경로로도 한 판을 점검합니다.

# 백엔드

FastAPI가 선택한 단원과 학년에 맞는 문제 5개를 배정하고 답변을 채점합니다. 세션과 답변은 SQLite에 저장하며, 부모 리포트는 해당 판의 기록으로 계산합니다.

## 로컬 실행

Python 3.11 이상과 uv가 필요합니다. 저장소 루트에서 서버를 시작합니다.

```sh
cd backend
uv sync --locked
uv run uvicorn app.main:app --reload
```

서버를 실행하면 브라우저에서 요청과 응답 형식을 확인할 수 있습니다. [로컬 API 문서](http://127.0.0.1:8000/docs) · [운영 API 문서](https://fastapi-production-51ba0362.up.railway.app/docs)

## 게임 API

| 메서드 | 경로 | 기능 |
| --- | --- | --- |
| `POST` | `/api/sessions` | 닉네임, 단원, 학년으로 한 판을 시작하고 `session_id`를 발급합니다. |
| `GET` | `/api/rounds?session_id={session_id}` | 해당 판에 배정된 문항을 순서대로 조회합니다. |
| `POST` | `/api/sessions/{session_id}/answers` | 답변을 제출하고 라운드 점수와 누적 점수를 받습니다. |
| `GET` | `/api/sessions/{session_id}/report` | 거짓말 유형별 정답률과 교과서 확인 기록을 조회합니다. |

세션 생성 요청에서 `level`은 `low`(1~3학년) 또는 `high`(4~6학년), `unit`은 `solar`, `animal`, `plant`, `water`, `body` 중 하나입니다. 기본값은 `high`와 `solar`입니다.

## 문항 관리

- 태양계 문항은 `data/rounds.low.json`(저학년)과 `data/rounds.json`(고학년)에서 수정하고, 바뀐 파일을 같은 이름으로 `../frontend/public/`에 복사합니다.
- 나머지 네 단원은 문항 원본을 수정한 뒤 `backend/`에서 `uv run python ../tools/build_units.py`를 실행합니다. 이 명령이 서버와 브라우저용 문항을 함께 갱신합니다. [문항 원본](../tools/units_content.py)

`backend/`에서 `uv run pytest`로 문항, 채점, 세션 저장을 검사합니다.

## 배포 설정

`FRONTEND_ORIGIN`에는 게임의 공개 주소를 지정합니다. SQLite 파일은 로컬에서 `backend/data/sessions.sqlite3`에 저장되며 `SESSIONS_DB`로 경로를 바꿀 수 있습니다. Docker 배포 시에는 `/data`에 영구 볼륨을 연결합니다. [Dockerfile](Dockerfile)

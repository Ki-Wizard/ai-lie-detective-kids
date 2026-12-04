# 1~3학년판 우주 (space_junior)

1~3학년이 고르는 판의 콘텐츠입니다. **아직 게임에 연결되지 않았습니다.**

| 파일 | 내용 |
|---|---|
| `source.txt` | 원문 9문장. 사진으로 바로 확인되는 사실만 씀 |
| `rounds.json` | 3라운드 (쉬움 L1 → 거짓말 없음 → 보통 L4). 4~6학년판 형식 + `grade_band`, `image_cards` |

## 연결하려면

**백엔드 (팀원 A)**
- `models.py`의 `Unit = Literal["solar"]`와 `rounds.schema.json`의 `"unit": {"const": "solar"}`에 `space_junior` 추가
- 원문을 단원별로 읽기 (지금은 `backend/data/source.txt` 하나)
- 1~3학년판은 3라운드 고정 순서로 내려 주기

**프론트**
- 학년 선택 버튼 1~6. 1~3은 `space_junior`, 4~6은 `solar`
- 확인 버튼은 `image_cards` 사진 패널. 카드를 누르면 설명을 읽어 줌
- 사진: `frontend/public/images/space_junior/{ID}.jpg` (NASA 사진, 카드 아래 "사진: NASA" 표시, 로고 금지)
- 대사: `frontend/src/lib/lines.ts`의 `ROBOT_LINES.junior`

이 파일을 `backend/data/rounds.json`에 합치지 마세요. 단원 값 검사에서 떨어집니다.

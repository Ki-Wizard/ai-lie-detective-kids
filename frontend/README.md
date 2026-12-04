# 프런트엔드

React, TypeScript, Vite로 게임 화면과 부모 리포트를 제공합니다. `frontend/`에서 `npm ci`로 의존성을 설치합니다.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 |
| `npm test` | 세션 기록과 오답 수첩 테스트 |
| `npm run lint` | 코드 검사 |
| `npm run build` | 타입 검사 후 `dist/`에 배포 파일 생성 |
| `npm run preview` | 빌드한 게임을 로컬에서 실행 |

## API 연결

기본 설정에서는 `public/`의 단원별·학년별 문항을 사용합니다. 서버에서 채점하려면 백엔드를 먼저 실행한 뒤 `frontend/`의 PowerShell에서 다음 명령을 실행합니다. [백엔드 실행 방법](../backend/README.md)

```powershell
$env:VITE_USE_API = 'true'
npm run dev
```

로컬 개발 서버는 `/api` 요청을 `http://localhost:8000`으로 전달합니다. 게임 도중 API 연결이 끊기면 그 판의 남은 답변은 브라우저에서 채점하고 저장합니다.

프런트엔드와 API를 서로 다른 주소에 배포할 때는 `VITE_USE_API=true`와 `VITE_API_ORIGIN`(API의 HTTPS 주소)을 설정한 뒤 빌드합니다.

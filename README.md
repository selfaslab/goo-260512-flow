# FlowGuard AI

한국투자증권(KIS) 수급 데이터를 불러와 DB에 저장하고, AI가 리스크 점수·의견을 보여 주는 로컬 웹앱입니다.
<img width="1087" height="901" alt="flow0" src="https://github.com/user-attachments/assets/a415a0b5-3cf2-452e-9ef8-8b1f6f783965" />



## 보안 · 본인 API 키

- **이 저장소에는 API 키, `DATABASE_URL`, 계정 비밀번호, 개인정보를 넣지 마세요.** GitHub에 올라가면 누구나 볼 수 있습니다.
- 저장소를 받은 뒤 **루트에 `.env.local` 파일만** 만들고(파일 이름 고정), **본인이 발급받은 키**만 넣습니다. Git은 기본적으로 `.env.local`을 무시합니다.
- 루트의 **`.env.example`** 을 복사해 이름을 `.env.local`로 바꾼 다음, 각 항목을 채우면 됩니다. 예시 파일에는 값이 비어 있습니다.
- 과거에 키를 코드나 이슈에 붙여 넣었다면, **한국투자·OpenAI·Google 등 대시보드에서 해당 키를 폐기하고 새로 발급**하세요.

## 빠른 시작

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
# .env.local 을 열어 DATABASE_URL, KIS_*, LLM 키 등을 본인 값으로 채웁니다.
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 을 엽니다.

<img width="957" height="622" alt="flow" src="https://github.com/user-attachments/assets/ca14d6f3-1b4c-4dad-b357-bc78b30364a0" />

## API 키 넣는 곳 (`.env.local`)

프로젝트 **루트**에 `.env.local` 을 만들고 아래 이름으로만 채웁니다. (대소문자 그대로)

| 변수 | 어디서 발급 | 용도 |
|------|-------------|------|
| `DATABASE_URL` | **Neon** 또는 **Supabase** Postgres 연결 문자열 | 종목·수급·AI 리포트 저장 (Drizzle) |
| `KIS_API_KEY` | 한국투자증권 Open API **앱키** | 시세·수급 조회 |
| `KIS_API_SECRET` | 한국투자증권 Open API **앱시크릿** | 위와 함께 토큰 발급 |
| `KIS_URL` | [한국투자 개발자센터](https://github.com/koreainvestment/open-trading-api) 문서 (실전/모의 URL) | API 서버 주소 (실전: `https://openapi.koreainvestment.com:9443`) |
| `OPENAI_API_KEY` | OpenAI | 실제 GPT 분석 (없으면 데모 문구·샘플 점수) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Google AI Studio 등 | 실제 Gemini 분석 (없으면 데모) |

선택: `GEMINI_MODEL`, `KIS_USER_AGENT`, `KIS_DEBUG_FIELDS` — 자세한 주석은 `.env.example` 참고.

**정리:** 커밋·푸시되는 것은 **`.env.example`(빈 값)** 뿐이고, **`.env.local`은 절대 올리지 마세요.**


## DB 한 번만

```bash
npm run db:push    # 테이블 생성·변경 반영
npm run db:seed    # 주요 종목명 검색용 데이터 (선택)
```

## DB 연결 오류 (`getaddrinfo ENOTFOUND`)

에러에 **`ENOTFOUND`** / **`getaddrinfo`** 가 보이면 **테이블 문제가 아니라** `DATABASE_URL` 안의 **호스트 이름을 PC가 찾지 못한 것**입니다.

- Supabase: 대시보드 **Project Settings → Database** 에서 URI 재복사. 비밀번호 특수문자는 **URL 인코딩**.
- Windows에서 `db.*.supabase.co` DNS가 안 되면 **Connect → Session pooler · IPv4 · 5432** URI 시도.
- 그래도 안 되면 **Neon** 등 다른 Postgres 호스트의 연결 문자열 사용.
- 터미널에서 **`npm run db:check-url`** 로 파싱·DNS만 확인할 수 있습니다(비밀번호 미출력).

## 배포·기타

배포 시에도 호스팅 환경의 **환경 변수**에 위와 같은 **이름**으로 본인 키를 넣으면 됩니다. 저장소나 스크린샷에 키가 노출되지 않게 주의하세요.

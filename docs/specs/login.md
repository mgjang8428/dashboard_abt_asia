# 로그인

| 항목 | 내용 |
|---|---|
| 상태 | 승인 |
| 작성일 | 2026-12-23 |
| 승인일 | 2026-12-23 |
| 브랜치 | `feature/login` |

> 상태가 **승인**이 된 뒤에 구현을 시작한다. 구현 중 명세와 다르게 해야 하면 이 문서를 먼저 고치고 다시 승인받는다.

## 1. 배경

- 지금 웹앱은 URL만 알면 누구나 접속할 수 있고 배포자 권한으로 실행된다. 이 상태로 데이터를 다루는 API를 만들면 누구나 시트를 읽고 쓸 수 있으므로, 로그인을 먼저 만든다.
- 직원뿐 아니라 관리자가 허용한 외부인도 쓴다. 외부인은 회사 도메인이 아닌 Google 계정(개인 Gmail 등)을 쓸 수 있다.
- GAS의 `Session.getActiveUser()`는 배포 계정과 도메인이 다른 사람의 메일을 주지 않으므로 쓸 수 없다. 그래서 OAuth 2.0(Google로 로그인)을 쓴다.

## 2. 요구사항

### 해야 하는 것

- [ ] "Google로 로그인" 버튼으로 로그인한다. 도메인과 상관없이 Google 계정이면 된다.
- [ ] `accounts`에 등록된 계정만 로그인할 수 있다. 등록되지 않은 계정은 거부하고 아무것도 저장하지 않는다.
- [ ] 첫 로그인 때 `sub`를 저장하고, 그 뒤에는 `sub`로 계정을 찾는다.
- [ ] 로그인하면 세션 토큰을 발급하고, secure API는 요청마다 토큰과 계정을 확인한다.
- [ ] 로그아웃할 수 있다.
- [ ] 모든 API에 필터 체인을 적용하고, 라우트를 anonymous와 secure로 나눈다.
- [ ] 에러 응답의 형식을 하나로 맞춘다.

### 하지 않는 것

- 권한 4단계와 권한별 제한 (별도 명세)
- 관리자의 계정 추가 화면 (그 전까지는 시트에 직접 추가)
- Google 계정이 아닌 로그인(비밀번호, 인증번호 등)
- 접속 기록 저장, 모든 기기에서 로그아웃
- 메인 화면의 메뉴와 내용

## 3. 도메인 모델

시트 변경은 없다. `docs/specs/account.md`의 `Account`, `User`를 쓴다.

### 로그인 흐름

```
1. 로그인 화면: client가 임의의 state를 만들어 sessionStorage에 저장
2. GET /auth/url → Google 로그인 주소를 받아 버튼에 연결
3. 버튼 클릭 → Google에서 계정 선택 → 웹앱 주소로 돌아옴 (?code=...&state=...)
4. client: state가 저장한 값과 같은지 확인하고, 주소창에서 code와 state를 지움
5. POST /auth/login { code } → server가 Google에서 code를 ID 토큰으로 교환
6. 계정 확인 → 세션 토큰 발급 → client가 sessionStorage에 저장
7. 이후 모든 요청에 세션 토큰을 함께 보냄
```

- 요청하는 권한은 `openid email`뿐이다. `prompt=select_account`로 항상 계정을 고르게 한다.
- `state`는 다른 사람이 만든 로그인 링크로 엉뚱한 계정에 로그인되는 것을 막는다. 값이 다르면 로그인하지 않는다.

### 계정 확인 규칙

ID 토큰에서 `sub`, `email`, `email_verified`를 얻는다. client가 보낸 메일이나 `sub`는 믿지 않는다.

1. ID 토큰의 `aud`가 우리 클라이언트 ID인지, `iss`가 Google인지, 만료되지 않았는지, `email_verified`가 참인지 확인한다. 하나라도 아니면 거부한다. (토큰은 server가 Google에서 HTTPS로 직접 받으므로 서명은 따로 검증하지 않는다)
2. `sub`가 같은 계정이 있으면 로그인한다. Google 계정의 메일이 바뀌었어도 `accounts.email`은 고치지 않는다.
3. 없으면 메일이 같은 계정을 찾는다.
   - 계정의 `sub`가 비어 있으면 `sub`를 저장하고 로그인한다.
   - 다른 `sub`가 저장돼 있으면 거부한다. 같은 메일을 다른 사람이 다시 받은 경우다.
4. 둘 다 없으면 거부한다.

- 삭제된 계정은 없는 것으로 본다. 연결된 `users` 행이 없어도 로그인할 수 있다.

### 세션 규칙

- 토큰은 추측할 수 없는 임의의 값이다. server는 `CacheService`에 **토큰의 SHA-256 해시 → `account_num`** 만 저장한다.
- 로그인한 뒤 6시간이 지나면 만료된다(`CacheService`의 최대 시간). 만료되면 다시 로그인한다.
- client는 `sessionStorage`에 보관한다. 새로고침하면 유지되고, 탭을 닫으면 로그아웃된다.
- 요청마다 `accounts`에서 계정을 다시 찾는다. 계정을 삭제하면 다음 요청부터 거부된다.
- 로그아웃하면 server의 세션도 지운다.
- 토큰은 주소에 넣지 않는다. `code`, 토큰, 보안 비밀번호는 로그와 에러 메시지에 남기지 않는다.

### 설정

| 스크립트 속성 | 값 |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | OAuth 클라이언트 보안 비밀번호. 저장소와 client에 절대 넣지 않는다 |
| `GOOGLE_REDIRECT_URI` | 웹앱 주소(`https://script.google.com/macros/s/.../exec`). 클라이언트에 등록한 승인된 리디렉션 URI와 정확히 같아야 한다 |

- 환경(개인, feature, develop, 운영)마다 웹앱 주소가 다르므로 주소를 각각 등록한다.
- 개발은 개인 Google 계정의 OAuth 클라이언트로 하고, 운영 전에 회사 계정의 클라이언트로 바꾼다. 같은 사람의 `sub`는 클라이언트가 바뀌어도 같다.
- 동의 화면은 "외부"로 만든다. 테스트 상태에서는 등록한 테스트 사용자만 로그인할 수 있다.
- 웹앱 설정은 그대로 둔다(`USER_DEPLOYING`, `ANYONE_ANONYMOUS`). 화면 파일에는 데이터가 없고, 데이터 API는 모두 인증 필터가 막는다.

## 4. API

| Method | URL | 구분 | 요청 | 응답 `data` | 에러 |
|---|---|---|---|---|---|
| GET | `/auth/url` | anonymous | `params: { state }` | `{ url }` | 400 |
| POST | `/auth/login` | anonymous | `data: { code }` | `{ token }` | 400, 401, 403 |
| POST | `/auth/logout` | secure | 없음 | `null` | 401 |
| GET | `/me` | secure | 없음 | `{ email, user }` | 401 |

- `ApiRequest`에 `token?: string`을 추가한다. client와 server의 타입을 함께 고친다.
- `user`는 연결된 사용자가 없으면 `null`이고, 있으면 `{ name, english_name, corporation, team, part, position }`이다. 번호와 `sub`는 보내지 않는다.

### 필터 체인

```
serverApi → 공통 필터 → 라우트 찾기(404) → 인증 필터(secure만, 401) → controller
           └────────── 어디서든 에러가 나면 advice가 에러 응답으로 변환 ──────────┘
```

- advice: 필터와 controller에서 난 에러를 아래 형식으로 바꾼다. 에러 응답은 여기서만 만든다.
- 라우트는 기본이 secure이고, anonymous로 열 API만 `config/securityConfig.ts`에 적는다. 공통 필터는 아직 없다.
- 인증 필터: 토큰으로 계정을 찾아 `context.account`에 담는다. controller는 이 값을 쓴다.

### 에러 응답

```ts
{ status: 403, data: { code: 'FORBIDDEN', message: '등록되지 않은 계정입니다: a@example.com' } }
```

| status | code | 언제 | message |
|---|---|---|---|
| 400 | `INVALID` | 요청 값이 잘못됨, `DomainError` | 에러 메시지 그대로 |
| 401 | `UNAUTHENTICATED` | 토큰 없음·만료, 삭제된 계정의 토큰, `code` 교환 실패 | 다시 로그인해 주세요 |
| 403 | `FORBIDDEN` | 계정 확인 규칙에서 거부됨 | 등록되지 않은 계정입니다: (메일) |
| 404 | `NOT_FOUND` | 없는 라우트 | 없는 API입니다: (method url) |
| 500 | `INTERNAL` | 그 외 모든 에러 | 서버 오류가 발생했습니다 |

- 500의 자세한 내용은 GAS 실행 기록에만 남긴다.
- client는 200번대가 아니면 `status`, `code`, `message`를 가진 `ApiError`를 던진다.

### server 구조

```
server/src/
  config/filterConfig.ts      공통 필터 목록과 순서
  config/securityConfig.ts    anonymous API 목록, secure 필터 목록
  api/advice/                 에러를 응답으로 변환
  api/filter/                 filterChain.ts, auth/ 인증 필터
  api/controller/, api/route/ auth, me
  domain/auth/service/        로그인, 로그아웃, 토큰으로 계정 찾기
  domain/auth/repository/     Google 토큰 교환(UrlFetchApp), 세션 저장(CacheService)
```

Google 토큰 교환과 세션 저장은 인터페이스를 두고 테스트에서 가짜로 바꾼다.

## 5. 화면

프로토타입의 로그인 화면(로고, "인사 통합 대시보드", "Google로 로그인" 버튼)을 따른다.

| 상태 | 표시 |
|---|---|
| 확인 중 | 로딩 표시 (저장된 토큰 확인, Google에서 돌아온 직후) |
| 로그인 전 | 로그인 화면 |
| 로그인됨 | 메인 화면. 위쪽에 이름(없으면 메일), 메일, 로그아웃 버튼. 내용은 비워 둔다 |
| 403 | 로그인 화면에 에러 메시지와 "담당자에게 문의 바랍니다". 버튼을 눌러 다른 계정으로 다시 시도할 수 있다 |
| 401 | 토큰을 지우고 로그인 화면으로 이동. "다시 로그인해 주세요" |
| Google에서 취소, `state` 불일치 | 로그인 화면에 "로그인하지 못했습니다. 다시 시도해 주세요" |
| 그 외 에러 | "불러오지 못했습니다"와 다시 시도 버튼 |

client 코드는 server처럼 도메인별로 나눈다: `client/src/auth/` 아래 `model/`, `viewmodel/`, `view/`.

## 6. 완료 기준

자동 테스트 (`npm test --prefix server`, Google과 세션 저장소는 가짜)

- [ ] 등록된 메일로 처음 로그인하면 토큰이 나오고 `sub`가 저장된다. 다시 로그인하면 `sub`로 찾는다.
- [ ] Google 계정의 메일이 바뀌어도 `sub`가 같으면 로그인되고 `accounts.email`은 그대로다.
- [ ] 등록되지 않은 계정, 삭제된 계정, 같은 메일에 다른 `sub`가 저장된 계정은 403이고 시트가 바뀌지 않는다.
- [ ] `aud`나 `iss`가 다르거나, 만료됐거나, `email_verified`가 거짓인 토큰은 거부된다.
- [ ] 토큰이 없거나 틀리면 secure API는 401이고 controller가 실행되지 않는다. 로그아웃한 토큰과 삭제된 계정의 토큰도 401이다.
- [ ] 세션 저장소에 토큰 원문이 저장되지 않는다.
- [ ] `GET /me`에 메일과 사용자 정보가 나오고 번호와 `sub`는 없다. 연결된 사용자가 없으면 `user`가 `null`이다.
- [ ] 없는 라우트는 404, `DomainError`는 400, 그 외 에러는 500이고, 500 응답에 원래 에러 내용이 없다.

빌드와 feature 웹앱에서 직접 확인

- [ ] client lint, client·server 빌드가 성공하고, 저장소와 `dist/`에 보안 비밀번호가 없다.
- [ ] 회사 계정과 개인 Gmail 계정(둘 다 등록됨)으로 각각 로그인된다.
- [ ] 등록되지 않은 계정으로 로그인하면 안내와 메일이 보인다.
- [ ] 로그인 후 주소창에 `code`가 남지 않고, 새로고침해도 로그인이 유지된다.
- [ ] 로그아웃하면 로그인 화면이 나오고, 새로고침해도 다시 로그인되지 않는다.

## 7. 작업 단계

1. **흐름 실험** (개인 GAS 프로젝트): 아래를 확인한다. 안 되는 것이 있으면 멈추고 이 명세를 고친다.
   - 웹앱 주소(`/exec`)를 리디렉션 URI로 등록하고, `code`를 가지고 돌아올 수 있는가
   - 화면(iframe) 안의 버튼에서 Google 로그인으로 이동할 수 있는가
   - 돌아온 뒤 client가 `code`를 읽고 주소창에서 지울 수 있는가
   - Google에 다녀온 뒤에도 `sessionStorage`의 `state`가 남아 있는가
2. server: 에러 응답 형식, 필터 체인, anonymous·secure 라우트 — 테스트
3. server: Google 토큰 교환, 계정 확인 규칙, 세션, `/auth/*` — 테스트
4. server: 인증 필터, `GET /me` — 테스트
5. client: `ApiError`, 토큰 전달, 로그인 화면과 상태별 화면
6. README에 OAuth 클라이언트 만들기, 스크립트 속성, 권한 승인, 계정 등록 방법 추가
7. feature 웹앱에서 직접 확인

사람이 준비할 것: OAuth 클라이언트 생성, 스크립트 속성 3개 입력, 배포 계정의 GAS 권한 승인, 테스트 사용자와 `accounts` 등록.

## 8. 변경 이력

승인 후 바뀐 내용과 이유.

| 날짜 | 변경 내용 | 이유 |
|---|---|---|
| 2026-12-23 | 에러 처리를 에러 필터에서 `advice/`로 옮김. secure 설정을 `config/securityConfig.ts`에 두고 기본을 secure로 함. API 동작은 같음 | 에러 처리는 요청을 거르는 일과 역할이 다르고, 열려 있는 API를 한 곳에서 확인하기 위해 |
| 2026-12-23 | server 폴더를 `api/`, `domain/`으로 묶음에 따라 경로 수정 | `docs/decisions.md`의 폴더 결정 |

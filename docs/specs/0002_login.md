# 로그인

| 항목 | 내용 |
|---|---|
| 상태 | 구현 완료 |
| 작성일 | 2026-12-23 |
| 승인일 | 2026-12-23 |
| 브랜치 | `feature-fin/jmg/login` |

> 상태가 **승인**이 된 뒤에 구현을 시작한다. 구현 중 명세와 다르게 해야 하면 이 문서를 먼저 고치고 다시 승인받는다.

## 1. 배경

- 지금 웹앱은 URL만 알면 누구나 접속할 수 있고 배포자 권한으로 실행된다. 이 상태로 데이터를 다루는 API를 만들면 누구나 시트를 읽고 쓸 수 있으므로, 로그인을 먼저 만든다.
- 직원뿐 아니라 관리자가 허용한 외부인도 쓴다. 외부인은 회사 도메인이 아닌 Google 계정(개인 Gmail 등)을 쓸 수 있다.
- GAS의 `Session.getActiveUser()`는 배포 계정과 도메인이 다른 사람의 메일을 주지 않으므로 쓸 수 없다. 그래서 OAuth 2.0(Google로 로그인)을 쓴다.

## 2. 요구사항

### 해야 하는 것

- [x] "Google로 로그인" 버튼으로 로그인한다. 도메인과 상관없이 Google 계정이면 된다.
- [x] `직원_계정`에 등록된 `활성` 계정만 로그인할 수 있다. 등록되지 않았거나 차단된 계정은 거부하고 아무것도 저장하지 않는다.
- [x] 첫 로그인 때 `sub`를 저장하고, 그 뒤에는 `sub`로 계정을 찾는다.
- [x] 로그인하면 AccessToken과 RefreshToken을 발급하고, secure API는 요청마다 AccessToken과 계정을 확인한다.
- [x] AccessToken이 만료되면 RefreshToken으로 사용자 모르게 갱신한다.
- [x] 로그아웃할 수 있다.
- [x] 모든 API에 필터 체인을 적용하고, 라우트를 anonymous와 secure로 나눈다.
- [x] 에러 응답의 형식을 하나로 맞춘다.

### 하지 않는 것

- 권한별 메뉴 접근 제한 ([0009](0009_menu-access.md))
- 관리자의 계정 추가 화면 (그 전까지는 시트에 직접 추가)
- Google 계정이 아닌 로그인(비밀번호, 인증번호 등)
- 접속 기록 저장, 모든 기기에서 로그아웃
- 메인 화면의 메뉴와 내용

## 3. 도메인 모델

`docs/specs/0001_account.md`의 `Account`, `Employee`를 쓰고, 로그인 세션을 저장하는 `Session`을 추가한다.

### 로그인 흐름

```
1. 로그인 화면: client가 임의의 state를 만들어 sessionStorage에 저장
2. GET /auth/url → Google 로그인 주소를 받아 버튼에 연결
3. 버튼 클릭 → Google에서 계정 선택 → 웹앱 주소로 돌아옴 (?code=...&state=...)
4. client: state가 저장한 값과 같은지 확인하고, 주소창에서 code와 state를 지움
5. POST /auth/login { code } → server가 Google에서 code를 ID 토큰으로 교환
6. 계정 확인 → 두 토큰 발급 → client가 보관
7. 이후 모든 요청에 AccessToken을 함께 보냄
8. 401을 받으면 POST /auth/refresh로 두 토큰을 새로 받고 원래 요청을 다시 보냄
```

- 요청하는 권한은 `openid email`뿐이다. `prompt=select_account`로 항상 계정을 고르게 한다.
- `state`는 다른 사람이 만든 로그인 링크로 엉뚱한 계정에 로그인되는 것을 막는다. 값이 다르면 로그인하지 않는다.

### 계정 확인 규칙

ID 토큰에서 `sub`, `email`, `email_verified`를 얻는다. client가 보낸 메일이나 `sub`는 믿지 않는다.

1. ID 토큰의 `aud`가 우리 클라이언트 ID인지, `iss`가 Google인지, 만료되지 않았는지, `email_verified`가 참인지 확인한다. 하나라도 아니면 거부한다. (토큰은 server가 Google에서 HTTPS로 직접 받으므로 서명은 따로 검증하지 않는다)
2. `sub`가 같은 계정이 있으면 로그인한다. Google 계정의 메일이 바뀌었어도 저장된 메일은 고치지 않는다.
3. 없으면 메일이 같은 계정을 찾는다.
   - 계정의 `sub`가 비어 있으면 `sub`를 저장하고 로그인한다. 저장하기 직전에 잠금 안에서 메일로 다시 찾아, 그 사이 메일이 바뀌었거나 차단됐으면 거부한다.
   - 다른 `sub`가 저장돼 있으면 거부한다. 같은 메일을 다른 사람이 다시 받은 경우다.
4. 둘 다 없으면 거부한다.
5. 찾은 계정의 상태가 `활성`이 아니면 거부한다. `sub`도 저장하지 않는다.

- 삭제된 계정은 없는 것으로 본다. 직원 정보가 삭제됐어도 계정이 있으면 로그인할 수 있다.

### 토큰 규칙

| | AccessToken | RefreshToken |
|---|---|---|
| 쓰는 곳 | 모든 secure API 요청 | `POST /auth/refresh`만 |
| 유지 시간 | 발급 후 30분 | 로그인 후 12시간. 갱신해도 늘어나지 않는다 |
| server 저장 | `CacheService` | 정제 스프레드시트의 `로그인_세션` 탭 |

- 두 토큰은 추측할 수 없는 임의의 값이고, server에는 **SHA-256 해시만** 저장한다.
- 캐시는 30분을 보장하지 않는다. AccessToken이 일찍 지워지면 갱신하면 된다.
- 요청마다, 그리고 갱신할 때도 `직원_계정`에서 계정을 다시 찾는다. 계정을 삭제하거나 차단하면 다음 요청부터 거부된다.
- 로그아웃하면 AccessToken과 세션을 모두 지운다.
- 토큰은 주소에 넣지 않는다. `code`, 토큰, 보안 비밀번호는 로그와 에러 메시지에 남기지 않는다.

### 갱신 규칙

RefreshToken은 `<세션 키>.<비밀 값>` 형태다. 세션 키는 로그인하는 동안 그대로이고, 비밀 값은 갱신할 때마다 바뀐다.

1. 세션 키로 세션을 찾는다. 없거나 12시간이 지났으면 거부한다.
2. 계정이 삭제되거나 차단됐으면 세션을 지우고 거부한다.
3. 비밀 값이 지금 값과 같으면 두 토큰을 새로 발급한다.
4. 바로 전 값이고 교체한 지 1분이 지나지 않았으면 3과 같이 발급한다. 갱신 응답을 받지 못해 다시 시도한 경우다.
5. 그 외의 값이면 훔친 토큰이 쓰인 것으로 보고 세션을 지우고 거부한다.

- 확인과 저장은 잠금 안에서 한다.
- 세션을 지워도 이미 발급된 AccessToken은 최대 30분 동안 남을 수 있다(로그아웃에 쓴 토큰은 바로 지운다).
- 탭을 복제하면 두 탭이 같은 토큰을 써서 5번으로 끊길 수 있다. 다시 로그인하면 되므로 허용한다.

### 저장소: `로그인_세션` 탭

| 시트 열 | 코드 | 설명 |
|---|---|---|
| `세션_id` | `session_id` | PK. `sequences`에 `로그인_세션` 행이 필요하다 |
| `계정_id` | `account_id` | FK → `직원_계정.계정_id` |
| `세션키` | `session_key` | 세션 키의 해시 |
| `토큰해시` | `token_hash` | 지금 비밀 값의 해시 |
| `이전해시` | `previous_hash` | 바로 전 비밀 값의 해시. 갱신한 적이 없으면 빈 값 |
| `순환시각` | `rotated_at` | 마지막 교체 시각. 갱신한 적이 없으면 빈 값 |
| `생성시각` | `created_at` | 로그인 시각 |
| `만료시각` | `expires_at` | 만료 시각 |

- 업무 데이터가 아니므로 `updated_at`, `deleted_at`을 두지 않고, **행을 실제로 지운다**(소프트 삭제의 예외).
- 만료된 세션은 누군가 로그인할 때 함께 지운다.

### client 보관

- 두 토큰은 Zustand의 `persist`로 `sessionStorage`에 보관한다(`client/src/api/tokenStore.ts`, React에 의존하지 않는 `createStore`). 새로고침하면 유지되고, 탭을 닫으면 로그아웃된다.
- 내 정보와 로그인 상태는 토큰과 나눠 `client/src/store/auth/`의 store에 둔다. View는 토큰을 쓰지 않는다.
- 401을 받으면 갱신하고 원래 요청을 한 번만 다시 보낸다. 여러 요청이 동시에 401을 받아도 갱신은 한 번만 한다. 갱신도 401이면 토큰을 지우고 로그인 화면으로 간다.
- 화면의 스크립트는 토큰을 읽을 수 있다. 사용자가 입력한 HTML을 그대로 화면에 넣지 않는다.

### 설정

| 스크립트 속성 | 값 |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | OAuth 클라이언트 보안 비밀번호. 저장소와 client에 절대 넣지 않는다 |
| `GOOGLE_REDIRECT_URI` | 웹앱 주소(`https://script.google.com/macros/s/.../exec`). 클라이언트에 등록한 승인된 리디렉션 URI와 정확히 같아야 한다 |

- 환경(개인, feature, develop, 운영)마다 웹앱 주소가 다르므로 주소를 각각 등록한다.
- 개발은 개인 Google 계정의 OAuth 클라이언트로 하고, 운영 전에 회사 계정의 클라이언트로 바꾼다. 같은 사람의 `sub`는 클라이언트가 바뀌어도 같다.
- 동의 화면은 "외부"로 만든다. 기본 정보(`openid`, `email`)만 요청하므로 테스트 상태에서도 테스트 사용자로 등록하지 않은 사람이 로그인할 수 있다(2026-12-24 feature 웹앱에서 확인). 접근은 `직원_계정`으로 막는다.
- 웹앱 설정은 그대로 둔다(`USER_DEPLOYING`, `ANYONE_ANONYMOUS`). 화면 파일에는 데이터가 없고, 데이터 API는 모두 인증 필터가 막는다.

## 4. API

| Method | URL | 구분 | 요청 | 응답 `data` | 에러 |
|---|---|---|---|---|---|
| GET | `/auth/url` | anonymous | `params: { state }` | `{ url }` | 400 |
| POST | `/auth/login` | anonymous | `data: { code }` | `{ accessToken, refreshToken }` | 400, 401, 403 |
| POST | `/auth/refresh` | anonymous | `data: { refreshToken }` | `{ accessToken, refreshToken }` | 400, 401 |
| POST | `/auth/logout` | secure | 없음 | `null` | 401 |
| GET | `/me` | secure | 없음 | `{ email, is_admin, role_name, employee, menus }` | 401 |

- `ApiRequest`에 AccessToken을 담는 `token?: string`을 추가한다. client와 server의 타입을 함께 고친다.
- `employee`는 직원 정보가 삭제됐으면 `null`이고, 있으면 `{ name, corporation, team, part }`이다. 번호와 `sub`는 보내지 않는다.
- `role_name`은 `권한` 탭의 권한명이다. 탭에 없거나 삭제된 권한이면 `null`이다.
- `menus`는 볼 수 있는 메뉴의 배열이다(예: `["recruit"]`). 화면에 보여줄 때만 쓰고, 접근은 server의 메뉴 필터가 막는다([0009](0009_menu-access.md)).

### 필터 체인

```
serverApi → 공통 필터 → 라우트 찾기(404) → secure 필터(secure만) → controller
           └──────── 어디서든 에러가 나면 advice가 에러 응답으로 변환 ────────┘

secure 필터: 인증 필터(401) → 관리자 필터(403) → 메뉴 필터(403)
```

- advice: 필터와 controller에서 난 에러를 아래 형식으로 바꾼다. 에러 응답은 여기서만 만든다.
- 라우트는 기본이 secure이고, anonymous로 열 API만 `config/securityConfig.ts`에 적는다. 공통 필터는 아직 없다.
- 인증 필터: 토큰으로 계정을 찾아 `context.account`에 담는다. controller는 이 값을 쓴다.
- 메뉴 필터: 꺼진 메뉴의 API와 메뉴에 연결하지 않은 API는 관리자가 아니면 403이다. `/admin/` 밖에 새 API를 만들면 `config/securityConfig.ts`의 `menuRoutes`나 `openRoutes`에 적는다([0009](0009_menu-access.md)).

### 에러 응답

```ts
{ status: 403, data: { code: 'FORBIDDEN', message: '등록되지 않은 계정입니다: a@example.com' } }
```

| status | code | 언제 | message |
|---|---|---|---|
| 400 | `INVALID` | 요청 값이 잘못됨, `DomainError` | 에러 메시지 그대로 |
| 401 | `UNAUTHENTICATED` | 토큰 없음·만료, 삭제·차단된 계정의 토큰, `code` 교환 실패, 갱신 거부 | 다시 로그인해 주세요 |
| 403 | `FORBIDDEN` | 계정 확인 규칙에서 거부됨, 꺼진 메뉴의 API | 등록되지 않은 계정입니다: (메일) / 차단된 계정입니다: (메일) / 이 메뉴를 볼 권한이 없습니다 |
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
  api/dto/, domain/*/dto/     controller와 service가 주고받는 값
  domain/auth/service/        로그인, 갱신, 로그아웃, 토큰으로 계정 찾기
  domain/auth/repository/     Google 토큰 교환(UrlFetchApp), AccessToken(CacheService), 세션(Sheets)
```

Google 토큰 교환과 AccessToken 저장은 인터페이스를 두고 테스트에서 가짜로 바꾼다.

## 5. 화면

프로토타입의 로그인 화면(로고, "인사 통합 대시보드", "Google로 로그인" 버튼)을 따른다.

| 상태 | 표시 |
|---|---|
| 확인 중 | 로딩 표시 (저장된 토큰 확인, Google에서 돌아온 직후) |
| 로그인 전 | 로그인 화면 |
| 로그인됨 | 메인 화면. 위쪽에 이름(없으면 메일)과 그 오른쪽에 권한 이름, 메일, 로그아웃 버튼. 내용은 비워 둔다 |
| 403 | 로그인 화면에 에러 메시지와 "담당자에게 문의 바랍니다". 버튼을 눌러 다른 계정으로 다시 시도할 수 있다 |
| 401 (갱신도 실패) | 토큰을 지우고 로그인 화면으로 이동. "다시 로그인해 주세요" |
| Google에서 취소, `state` 불일치 | 로그인 화면에 "로그인하지 못했습니다. 다시 시도해 주세요" |
| 그 외 에러 | "불러오지 못했습니다"와 다시 시도 버튼 |

화면은 `client/src/pages/auth/`, 로그인 카드 틀은 `client/src/layouts/AuthLayout.tsx`, store는 `client/src/store/auth/`, 타입과 통신은 `client/src/model/auth/`에 둔다.

## 6. 완료 기준

자동 테스트 (`npm test --prefix server`, Google과 세션 저장소는 가짜)

- [x] 등록된 메일로 처음 로그인하면 토큰이 나오고 `sub`가 저장된다. 다시 로그인하면 `sub`로 찾는다.
- [x] Google 계정의 메일이 바뀌어도 `sub`가 같으면 로그인되고 저장된 메일은 그대로다.
- [x] 등록되지 않은 계정, 삭제되거나 차단된 계정, 같은 메일에 다른 `sub`가 저장된 계정은 403이고 시트가 바뀌지 않는다.
- [x] `aud`나 `iss`가 다르거나, 만료됐거나, `email_verified`가 거짓인 토큰은 거부된다.
- [x] 토큰이 없거나 틀리면 secure API는 401이고 controller가 실행되지 않는다. 로그아웃한 토큰과 삭제되거나 차단된 계정의 토큰도 401이다.
- [x] 캐시와 `로그인_세션` 탭에 토큰 원문이 저장되지 않는다.
- [x] 갱신하면 두 토큰이 새로 나오고, 만료 시각은 그대로다.
- [x] 바로 전 RefreshToken은 교체 후 1분 안에는 쓸 수 있고, 그 뒤에 쓰면 401이며 세션이 지워져 최신 RefreshToken도 쓸 수 없다.
- [x] 로그인 후 12시간이 지났거나, 로그아웃했거나, 계정이 삭제·차단됐으면 갱신은 401이다.
- [x] 로그인할 때 만료된 세션 행만 지워진다.
- [x] `GET /me`에 메일과 직원 정보가 나오고 번호와 `sub`는 없다. 직원이 삭제됐으면 `employee`가 `null`이다.
- [x] 없는 라우트는 404, `DomainError`는 400, 그 외 에러는 500이고, 500 응답에 원래 에러 내용이 없다.

빌드와 feature 웹앱에서 직접 확인

- [x] client lint, client·server 빌드가 성공하고, 저장소와 `dist/`에 보안 비밀번호가 없다.
- [x] 등록된 개인 Gmail 계정으로 로그인된다.
- [x] 등록되지 않은 계정으로 로그인하면 안내와 메일이 보인다.
- [x] 로그인 후 주소창에 `code`가 남지 않고, 새로고침해도 로그인이 유지된다. 탭을 닫으면 로그아웃된다.
- [x] AccessToken이 만료된 뒤에도 다시 로그인하지 않고 계속 쓸 수 있다.
- [x] 로그아웃하면 로그인 화면이 나오고, 새로고침해도 다시 로그인되지 않는다.

테이블 구조 변경 후 확인 (2026-12-24 변경분)

- [x] feature 웹앱에서 새 탭(`직원_계정`, `직원`, `로그인_세션`)으로 로그인, 새로고침, 로그아웃이 되고 이름이 보인다.
- [x] 계정의 상태를 `차단`으로 바꾸면 쓰던 화면은 다시 로그인하라고 나오고, 로그인하면 차단 안내가 나온다.

운영 전에 확인 (구현 완료의 조건은 아님. 중간에 확인하게 되면 체크한다)

- [ ] 등록된 회사 계정으로 로그인된다. 회사의 Google 관리자가 외부 앱 로그인을 막아 두었는지도 이때 확인한다.

## 7. 작업 단계

1. **흐름 실험** (개인 GAS 프로젝트): 아래를 확인한다. 안 되는 것이 있으면 멈추고 이 명세를 고친다.
   - 웹앱 주소(`/exec`)를 리디렉션 URI로 등록하고, `code`를 가지고 돌아올 수 있는가
   - 화면(iframe) 안의 버튼에서 Google 로그인으로 이동할 수 있는가
   - 돌아온 뒤 client가 `code`를 읽고 주소창에서 지울 수 있는가
   - Google에 다녀온 뒤에도 `sessionStorage`의 `state`가 남아 있는가
2. server: 에러 응답 형식, 필터 체인, anonymous·secure 라우트 — 테스트
3. server: Google 토큰 교환, 계정 확인 규칙, 세션, `/auth/*` — 테스트
   - 3-1. 두 토큰 구조로 변경: `sessions` 탭, AccessToken·세션 저장, `/auth/refresh` — 테스트
4. server: 인증 필터, `GET /me` — 테스트
5. client: `ApiError`, 토큰 보관·전달·갱신, 로그인 화면과 상태별 화면
6. README에 OAuth 클라이언트 만들기, 스크립트 속성, 권한 승인, 계정 등록 방법 추가
7. feature 웹앱에서 직접 확인

사람이 준비할 것: OAuth 클라이언트 생성, 스크립트 속성 3개 입력, 배포 계정의 GAS 권한 승인, `직원`·`직원_계정` 등록, 정제 스프레드시트에 `로그인_세션` 탭과 `sequences`의 `로그인_세션` 행 추가.

## 8. 변경 이력

승인 후 바뀐 내용과 이유.

| 날짜 | 변경 내용 | 이유 |
|---|---|---|
| 2026-12-23 | 에러 처리를 에러 필터에서 `advice/`로 옮김. secure 설정을 `config/securityConfig.ts`에 두고 기본을 secure로 함. API 동작은 같음 | 에러 처리는 요청을 거르는 일과 역할이 다르고, 열려 있는 API를 한 곳에서 확인하기 위해 |
| 2026-12-23 | server 폴더를 `api/`, `domain/`으로 묶음에 따라 경로 수정 | `docs/decisions.md`의 폴더 결정 |
| 2026-12-23 | 세션 토큰 하나를 AccessToken(캐시, 30분)과 RefreshToken(Sheets, 12시간)으로 나눔. 갱신 API와 `sessions` 탭 추가. client는 Zustand로 보관 | 캐시가 일찍 지워져 로그아웃될 수 있는 문제를 해결하고, 일반적인 두 토큰 구조를 쓰기로 한 사용자 결정 |
| 2026-12-23 | 회사 계정 로그인 확인을 완료 기준에서 "운영 전에 확인"으로 옮김 | 지금 확인할 회사 계정이 없음. 코드는 메일 도메인을 구분하지 않음 |
| 2026-12-24 | 새 테이블 구조에 맞춤: `sessions` → `로그인_세션`, `차단` 계정 거부 추가, `GET /me`의 `user` → `employee`(영어 이름과 직책 제외) | 사용자가 정한 테이블 구조 |
| 2026-12-24 | `GET /me`에 `is_admin` 추가 | 0004 사용자 관리에서 관리자를 구분하기 위해 |
| 2026-12-24 | 첫 로그인의 `sub`를 저장하기 직전에 메일과 상태를 다시 확인 | 관리자의 메일 변경과 겹치면 예전 메일의 사람이 새 메일의 계정에 연결되던 문제 (사용자 승인) |
| 2026-12-24 | `GET /me`에 `role_name` 추가, 머리글의 이름 오른쪽에 권한 이름 표시 | 사용자 요청 |
| 2026-12-24 | 테스트 사용자를 등록하지 않아도 된다고 정정 | feature 웹앱에서 등록하지 않은 계정도 Google 화면을 통과하는 것을 확인 |
| 2026-12-26 | `GET /me`에 `menus`, 필터 체인에 메뉴 필터 추가 | [0009](0009_menu-access.md) 권한별 메뉴 접근 제한 (사용자 승인) |
| 2026-12-27 | client 파일 경로를 지금 폴더 구조에 맞춤. 동작은 바뀌지 않음 | client 폴더 구조 개편(`docs/decisions.md`의 "client 폴더는 역할별로 나누고 그 안을 도메인별로 나눔") (사용자 승인) |

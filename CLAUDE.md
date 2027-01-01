# CLAUDE.md

React 화면(`client/`)과 TypeScript 서버 코드(`server/`)를 빌드해 Google Apps Script(GAS) 웹앱으로 배포하는 프로젝트다. 에이비티아시아뿐 아니라 **모든 계열 법인**의 직원이 대상이고, 관리자가 접근을 허용한 사람도 쓸 수 있다. 사람이 읽는 설치·작업 안내는 `README.md`, 기능 명세와 결정 기록은 `docs/`에 있다.

## 최우선 규칙: GAS를 직접 건드리지 않는다

**GAS에 임의로 프로젝트를 생성/읽기/수정/삭제해서는 안 된다. GAS는 오로지 GitHub Actions를 통해서만 배포한다.** 다른 규칙이나 문서와 다르면 이 규칙을 따르고, 모든 에이전트에게도 적용한다.

- 모든 GAS 프로젝트와 그 안의 코드, 배포, 트리거, 스크립트 속성, 실행 기록, 권한 승인이 해당한다. 확인용·실험용도 안 된다.
- `clasp`, 브라우저, API 등 어떤 방법으로도 하지 않는다(`clasp list-scripts`, `pull`, `push`, `create-script` 등). 시트에서 **확장 프로그램 > Apps Script**를 여는 것도 새 프로젝트를 만들 수 있으므로 하지 않는다.
- GAS에서 확인하거나 설정할 것이 있으면 무엇을 왜 해야 하는지 알리고, 사용자가 직접 한다. README의 GAS 설정과 `clasp` 명령은 사람이 하는 절차다.

## 작업 규칙

- **세션을 시작하면 `docs/progress.md`와 작업자의 `docs/progress/[이름].md`를 먼저 읽는다.** 지금 하던 작업, 사용자 확인을 기다리는 것, 다음 할 일이 있다. 작업 단위가 끝나거나 상태가 바뀌면 두 파일을 함께 갱신한다.
- **새 라이브러리는 임의로 추가하지 않는다.** `npm install`로 의존성(dependencies, devDependencies 모두)을 추가하거나 버전을 바꾸기 전에 무엇을, 왜 추가하는지 사용자에게 설명하고 확인을 받는다. 기존 라이브러리나 표준 API로 해결할 수 있으면 그쪽을 먼저 쓴다.
- **작업량이 많으면 한 번에 다 하지 않는다.** 먼저 작업을 단계로 나눠 무엇을 어떤 순서로 할지 사용자에게 알리고, 한 단계씩 진행한다. 각 단계가 끝나면 결과를 공유하고 다음 단계로 넘어간다.
- **push는 곧 배포다.** 원격 저장소로 push하면 GitHub Actions가 빌드해서 GAS에 자동 배포한다. 사용자가 요청하지 않으면 push하지 않는다.
  - `feature/jmg/**`, `refact/jmg/**` 브랜치 push → `feature` environment 웹앱에 배포 (`.github/workflows/deploy-feature-jmg.yml`)
  - `feature/kjw/**` 브랜치 push → `feature-kjw` environment 웹앱에 배포 (`.github/workflows/deploy-feature-kjw.yml`)
  - `feature/pjh/**` 브랜치 push → `feature-pjh` environment 웹앱에 배포 (`.github/workflows/deploy-feature-pjh.yml`)
  - `feature/yys/**` 브랜치 push → `feature-yys` environment 웹앱에 배포 (`.github/workflows/deploy-feature-yys.yml`). 새로 온 사람은 자기 배포 설정(`deploy-feature-[이름].yml`)을 추가해야 배포된다
  - `develop` 브랜치 push → `develop` environment 웹앱에 배포 (`.github/workflows/deploy-develop.yml`)
- **`develop`에는 PR로만 합친다.** `main`, `develop`에서 직접 커밋하거나 push하지 않는다. GitHub 설정이 허용하더라도 하지 않는다. PR의 base는 `develop`이고, 사용자가 요청할 때만 만들고 합친다.
- **기능 개발은 브랜치를 만들고 시작한다.** 이름은 `feature/[이름]/[기능명]`이다(예: `feature/jmg/project-list`).
  - 파일을 고치기 전에 지금 브랜치를 확인한다. 그 기능의 브랜치가 아니면 최신 `develop`에서 새로 만든다.
  - 브랜치를 만들기 전에 `AskUserQuestion`으로 `[이름]`을 고르게 한다. 선택지는 `jmg`, `kjw`, `pjh`, `yys` 네 개를 이 순서로 보여준다. git 사용자 이름이나 이전 브랜치를 보고 짐작하지 않는다.
  - `[기능명]`은 명세 파일 이름에서 번호를 뺀 것이다. 명세가 없으면 제안하고 확인을 받는다.
- 브랜치 이름과 커밋 메시지는 `docs/git-convention.md`를 따른다.
- push 전에 아래가 모두 성공하는지 확인한다. client 빌드가 `dist/`를 비우므로 **client를 먼저** 빌드한다.

  ```bash
  npm run lint --prefix client
  npm run build --prefix client
  npm run build --prefix server
  npm test --prefix client
  npm test --prefix server
  ```

- 테스트는 Spring처럼 `server/test/`, `client/test/`에 각각의 `src/`와 같은 폴더 구조로 둔다. (예: `src/domain/account/service/accountService.ts` → `test/domain/account/service/accountService.test.ts`)
- Node 버전은 Volta로 고정되어 있다(루트 `package.json`). `volta pin`을 실행하지 않는다.
- 들여쓰기: client는 2칸, server는 4칸. 세미콜론은 쓰지 않는다.

## 팀 작업

여러 명이 각자의 브랜치, GAS 프로젝트, 정제 시트로 작업하고 `develop`에서 합친다.

- **작업자 확인**: 세션을 시작하면 지금 브랜치 `feature/[이름]/...`에서 작업자를 확인한다. `develop`처럼 이름이 없는 브랜치에서 작업자를 알아야 하면 선택지로 묻는다.
- **`docs/`는 함께 관리한다.** 누구나 고칠 수 있다. 다른 사람이 쓴 내용은 필요한 부분만 고치고, 충돌이 나면 한쪽을 버리지 않고 두 내용을 모두 살린다.
- **완료된 명세를 바꿀 때는 한 번 더 확인한다.** 상태가 `구현 완료`인 명세를 고쳐야 하면 무엇을 왜 바꾸는지, 어떤 기능에 영향이 있는지 먼저 보여주고 확인을 받는다. 다른 작업을 승인받았더라도 따로 확인받고, 변경 이력에 남긴다.
- **나눠서 관리할 문서는 main 문서와 이니셜 문서로 나눈다.** `docs/[문서].md`(main)에는 팀 전체가 알아야 하는 것을 계속 갱신하고, 각자의 세부 내용은 `docs/[문서]/[이름].md`에 적는다. 이니셜 문서는 그 사람 것만 고친다. 두 문서가 다르면 main 문서를 기준으로 맞춘다. 지금은 작업 현황(`progress`)만 이렇게 나눈다. 다른 문서를 나눠야 하면 제안하고 확인을 받는다.
- **작업 현황**: `docs/progress.md`에서는 "지금 하는 작업" 표의 자기 줄과 함께 할 일을, `docs/progress/[이름].md`에서는 세부 진행 상황을 고친다.
- **배포**: `feature/[이름]/...`를 push하면 그 사람의 GAS에 배포되고, 그 사람의 시트를 쓴다. 다른 사람의 브랜치에 push하거나 다른 사람의 GAS, 시트, 배포 설정을 고치지 않는다.
- **명세 승인**: 그 기능의 작업자가 승인한다. `develop`에 합칠 때 PR에서 다시 확인한다.
- **명세 번호**: 새 명세를 만들기 전에 `git fetch`하고, `develop`과 모든 원격 브랜치에서 쓰인 가장 큰 번호 + 1을 쓴다. 그래도 겹치면 나중에 합치는 쪽이 번호를 바꾼다.
- **시트 구조 변경**: 탭이나 열을 추가·변경·삭제하면 `docs/sheet-changes.md`에 적는다. `develop`을 받아 새 항목이 있으면 자기 시트에 반영할 것을 사용자에게 알린다.
- **함께 쓰는 코드**: `common/`, `config/`, 필터, 로그인, 권한 코드를 바꿔야 하면 이유와 영향을 먼저 설명하고 확인을 받는다. PR에도 적는다.
- **develop 반영**: 작업을 시작할 때와 PR을 만들기 전에 최신 `develop`을 반영하고 전체 검사를 다시 한다.
- **PR**: `.github/pull_request_template.md`의 항목을 채운다. 해당하는 것이 없으면 `없음`이라고 적는다.

## 개발 방식: SDD (Spec-Driven Development)

명세를 먼저 쓰고 승인받은 뒤 구현한다. 명세가 구현의 기준이다.

### 흐름

1. **명세 작성**: 사용자와 요구사항을 구체화해 `docs/specs/<번호>_<작업>.md`를 작성한다. `docs/specs/_template.md`를 복사해 쓰고, 상태는 `초안`이다. 번호는 작업 순서대로 4자리로 붙이고(예: `0004_project-list.md`), `docs/specs/README.md`의 목록에 추가한다.
2. **승인**: 사용자가 명세를 확인하면 상태를 `승인`으로 바꾸고 승인일을 적는다. **사용자가 승인하기 전에는 구현을 시작하지 않는다.**
3. **구현**: 명세의 작업 단계를 한 단계씩 진행한다. 명세에 없는 기능은 만들지 않는다.
4. **검증**: 명세의 완료 기준을 하나씩 확인하고 체크한다.
5. **완료**: 모든 완료 기준을 만족하면 상태를 `구현 완료`로 바꾼다.

### 규칙

- 사용자가 명세 없이 구현을 요청하면 먼저 명세를 작성할지 묻는다. 오타 수정, 빌드 설정, 문서 수정처럼 기능 동작이 바뀌지 않는 작업은 명세 없이 진행한다.
- 구현 중 명세와 다르게 해야 하면 코드를 먼저 바꾸지 않는다. 명세 수정안과 이유를 사용자에게 제안하고, 승인받으면 명세와 변경 이력을 고친 뒤 구현한다.
- 명세의 API, 도메인 모델과 실제 코드가 항상 일치해야 한다. 코드만 바뀌고 명세가 그대로인 상태로 작업을 끝내지 않는다.
- 폴더 구조, 파일 이름 규칙, 라이브러리 도입처럼 기능을 넘어서는 결정은 사용자와 정한 뒤 `docs/decisions.md`에 기록한다.

### 에이전트

`.claude/agents/`에 있다. 메인 세션이 흐름을 진행하고 단계마다 알맞은 에이전트에게 맡긴다.

- **작업을 시작하기 전에 에이전트 목록을 확인하고, 그 역할의 에이전트가 있으면 직접 하지 않고 맡긴다.** 맞는 에이전트가 없을 때만 메인 세션이 한다.
- 오타처럼 한두 줄만 고치는 작업, 사용자와의 대화, 커밋·push·PR은 메인 세션이 한다.
- 에이전트에게는 명세 경로, 맡길 단계, 이미 정한 것을 함께 알려 준다. 에이전트가 끝나면 메인 세션이 바뀐 내용과 테스트 결과를 직접 확인한 뒤 사용자에게 알린다.

| 단계 | 에이전트 | 모델 | 역할 |
|---|---|---|---|
| 명세 작성 | `spec-writer` | opus | 명세 초안 작성, 확인이 필요한 질문 정리. `docs/`만 수정 |
| 구현 | `server-developer` | sonnet | 명세대로 server 구현 |
| 구현 | `client-developer` | sonnet | 명세대로 client 구현 |
| 검증 | `tester` | sonnet | 완료 기준별 판정, lint·빌드·테스트 실행 |
| 리뷰 | `reviewer` | opus | 명세 일치, 아키텍처·GAS 규칙 위반 확인. 수정하지 않음 |

- 에이전트는 사용자에게 직접 질문할 수 없다. 에이전트가 보고한 질문과 명세 수정안은 메인 세션이 사용자에게 전달하고 답을 받는다.
- 명세 상태를 `승인`, `구현 완료`로 바꾸는 것은 사용자 확인 후 메인 세션이 한다.

### 문서 위치

| 문서 | 내용 | 언제 갱신하나 |
|---|---|---|
| `docs/specs/<번호>_<작업>.md` | 기능 명세 | 기능을 추가하거나 동작을 바꿀 때 |
| `docs/specs/README.md` | 명세 목록과 파일 이름 규칙 | 명세를 만들거나 상태가 바뀔 때 |
| `docs/fixes/<번호>_<작업>.md` | 이미 만든 기능을 고친 기록. 목록은 `docs/fixes/README.md` | 만든 기능을 고칠 때 |
| `docs/decisions.md` | 함께 정한 결정과 이유 | 기능을 넘어서는 결정을 했을 때 |
| `docs/progress.md` | 팀 전체의 작업 현황, 함께 할 일 | 작업 단위가 끝나거나 상태가 바뀔 때 |
| `docs/progress/[이름].md` | 각자의 세부 진행 상황, 확인 대기 | 위와 같음 |
| `docs/sheet-changes.md` | 정제 시트의 탭·열 변경 기록 | 탭이나 열을 바꿀 때 |
| `docs/git-convention.md` | 브랜치, 커밋 컨벤션 | 컨벤션을 바꾸기로 했을 때 |
| `README.md` | 설치, 실행, 브랜치, 배포 방법 | 실행 방법이나 배포 설정이 바뀔 때 |
| `CLAUDE.md` | Claude 작업 규칙 | 작업 규칙이나 아키텍처 규칙이 바뀔 때 |

## 빌드·배포 구조

| 폴더 | 스택 | 빌드 결과 |
|---|---|---|
| `client/` | React 19, TypeScript, Vite, Tailwind CSS, Zustand | `dist/index.html` (단일 파일) |
| `server/` | TypeScript, Vite (iife 번들) | `dist/Code.js` |

GAS에는 `dist/index.html`, `dist/Code.js`, `appsscript.json`만 올라간다(`.claspignore`).

```
View → ViewModel → api.get('/x') → google.script.run.serverApi → 필터 체인 → controller → service → repository
└──────────────── client ────────────────┘                      └──────────────── server ────────────────┘
```

## 아키텍처

DDD를 따른다. server의 폴더 구조는 아래와 같고, client의 폴더 구조는 "client: MVVM"에 있다. 새 구조가 필요하면 임의로 정하지 말고 제안한 뒤 확인을 받고, 정해진 것은 `docs/decisions.md`에 기록한다.

### server: controller - service - repository

`src/` 바로 아래에는 `config`, `api`, `trigger`, `domain`, `common`만 둔다. API 요청 처리는 `api/`, 업무 규칙과 데이터는 `domain/<도메인>/`에 두고, 폴더 이름은 단수로 쓴다. `api`와 `trigger`가 `domain`을 부르고, 반대로는 부르지 않는다.

```
server/src/
  main.ts
  config/   container.ts, filterConfig.ts, securityConfig.ts
  api/      types.ts, route/ controller/ dto/ filter/(filterChain.ts, auth/) advice/
  trigger/
  domain/
    account/  entity/ dto/ repository/(mapper/) service/
    employee/ entity/ dto/ repository/(mapper/) service/
    auth/     entity/ dto/ repository/(mapper/) service/
    role/     entity/ dto/ repository/(mapper/) service/   (읽기만)
    log/      entity/ dto/ repository/(mapper/) service/   (시스템 로그)
    setting/  entity/ dto/ repository/ service/   (시스템 설정, 스크립트 속성에 저장)
  common/   sheet/(시트 접근) lock/(잠금) logger/(시스템 로그 모으기) + 날짜, 에러, 동기화 로그   ← 여러 도메인이 함께 쓰는 것 (공통 열을 다루는 함수는 도메인마다 직접 적는다)
```

진입점은 두 갈래이고, 둘 다 같은 service를 쓴다.

```
[API]     serverApi → 필터 체인 → route → controller ─┐
                                                      ├→ service → repository
[트리거]  main.ts의 트리거 함수 → trigger ────────────┘
```

- 의존 방향은 위 화살표 한 방향이다. 역방향이나 계층 건너뛰기(controller → repository)를 하지 않는다. controller와 trigger는 서로 호출하지 않는다.
- **controller**: `ApiRequest`를 받아 `params`/`data`를 검증하고 service를 호출한 뒤 `ApiResponse`를 만든다. service가 준 `Result`에서 필요한 값만 골라 `Response`로 바꾼다. 비즈니스 로직을 두지 않는다.
- **trigger**: 시간 트리거나 GAS 편집기에서 실행되는 진입점. 시작·결과 로그, 에러 처리를 맡고 service를 호출한다. API가 아니므로 필터 체인을 거치지 않는다. 트리거 함수는 `main.ts`에서 export하고 `gasFunctions`에 등록한다.
- **service**: `Result`만 반환하고 엔티티를 밖으로 내보내지 않는다. `status` 같은 HTTP 개념을 모른다. 다른 도메인이 필요하면 그 도메인의 service를 호출하고, 다른 도메인의 repository를 직접 쓰지 않는다.
- **repository**: `SpreadsheetApp`, `DriveApp`, `PropertiesService`, `LockService` 등 GAS API는 repository와, repository·service가 쓰는 도구인 `common/sheet/`, `common/lock/`에서만 쓴다. 번호·메일로 찾기, 삭제된 행 제외 같은 조회도 repository가 맡는다. 저장 형식(시트 행 등)을 mapper로 엔티티로 변환해 반환한다.
- **mapper**: `repository/mapper/`에 둔다. 시트 행과 엔티티 사이의 형식 변환과 헤더 목록만 맡는다. GAS API를 쓰지 않고, repository에서만 호출한다. 메서드 이름은 `toEntity`, `toRecord`로 맞춘다.
- **의존성 연결**: Awilix 컨테이너(`src/config/container.ts`)에서만 한다. mapper, repository, service는 컨테이너에 등록하고, 의존성이 있으면 생성자에서 `{ 의존성 }`으로 받는다. 새로 만들면 `Cradle` 타입과 `register`에 추가한다. 의존성 이름은 등록한 이름과 같아야 한다. 컨테이너는 진입 계층(controller, filter, trigger)에서만 꺼내 쓴다. import는 GAS에서 돌아가는 `awilix/browser`에서 한다(`awilix`는 Node용).
  - 컨테이너에 등록한 클래스는 `container.ts` 밖에서 `new`로 직접 만들지 않는다. 진입 계층은 `container.cradle`에서 꺼내고, 그 외 계층은 생성자로 주입받는다. entity는 등록하지 않으므로 해당하지 않는다. 테스트에서는 `createTestContainer()`에서 꺼내 쓰고, 의존성이 없는 클래스의 단위 테스트에서만 직접 만들어도 된다.
- **DTO**: 계층마다 따로 두고, 클래스가 아니라 `interface`로 만든다. 값이 하나뿐이면 만들지 않는다.
  - controller(`api/dto/`): 받는 값 `<동작>Request`, 주는 값 `<내용>Response`. 변환은 `parse<이름>Request`(잘못된 값이면 `DomainError`), `to<이름>Response`.
  - service(`domain/<도메인>/dto/`): 받는 값 `<동작><도메인>Command`, 조건이 여러 개인 조회는 `<동작><도메인>Query`, 주는 값 `<내용>Result`. 변환은 `to<이름>Result`.
  - 도메인마다 `<도메인>Dto.ts` 파일 하나에 모은다. entity와 repository는 DTO를 import하지 않는다.
- **클래스**: entity, mapper, repository, service, 시트·잠금 접근은 모두 클래스로 만든다. 날짜 형식이나 시트 값 변환처럼 `common/`에서 함께 쓰는 순수 함수는 함수로 둔다. 보조 메서드는 `private`으로 둔다. GAS API를 직접 불러서 테스트에서 가짜로 바꾸는 것(`SheetClient`, `Lock`, `GoogleOAuthRepository`, `AccessTokenRepository`, `TokenGenerator`, `SettingRepository`, `ResumeExtractRepository`)만 인터페이스를 따로 둔다.
- **함수 순서**: 생성 → 조회 → 수정 → 삭제(CRUD) 순서로 두고, 복구나 보조 함수처럼 그 외의 함수는 그 아래에 둔다. 인터페이스와 구현의 순서를 맞춘다.
- **entity**: 엔티티 하나만 보고 판단할 수 있는 도메인 규칙과 불변식은 엔티티에 둔다. 고유성처럼 다른 행과 비교해야 하는 규칙은 service에 둔다. GAS API에 의존하지 않는 순수 TypeScript로 작성한다. 새로 만들 때는 `static create`, 상태를 바꿀 때는 엔티티의 메서드를 쓴다. 번호는 저장하기 전에 `null`이다. `{ ...entity }`로 복사하면 메서드가 사라지므로 복사해서 쓰지 않는다.

#### API 필터 체인과 접근 구분

Spring Security의 필터 구조처럼 요청 앞단·뒷단에 작업을 끼워 넣는다.

```
serverApi(request)
  → 공통 필터 (요청 로그 등)             ← 모든 API
  → 라우트 찾기 (없으면 404)
  → secure 필터 (인증 401, 권한 403 등)  ← secure API만
  → controller
  ← 필터들이 역순으로 응답을 받아 후처리
  ← 어디서든 에러가 나면 advice가 에러 응답으로 변환
```

- 필터는 `(request, context, next) => ApiResponse` 형태의 동기 함수다. `next()` 앞은 앞단 작업, `next()`가 돌려준 응답을 다루는 것은 뒷단 작업이다. 막아야 하면 `next()`를 부르지 않고 에러를 던진다.
- `context`는 요청 하나 동안만 쓰는 객체다. 인증된 사용자처럼 필터가 만든 값을 controller에 넘길 때 쓴다(GAS는 요청마다 새로 실행되고 세션이 없다).
- 라우트는 모두 `src/api/route/index.ts`에 등록하고, 기본은 **secure**(인증 필요)다. **anonymous**(인증 없이 허용)로 열 API만 `src/config/securityConfig.ts`의 `anonymousRoutes`에 적는다.
- 주소가 `/admin/`으로 시작하는 API는 관리자만 쓸 수 있다(`adminFilter`). 관리자용 controller, dto, route는 각 폴더의 `admin/`에 두고, 업무 규칙은 `domain/<도메인>/`에 둔다.
- `/admin/` 밖의 secure API는 `src/config/securityConfig.ts`의 `menuRoutes`(메뉴에 속함)나 `openRoutes`(메뉴와 상관없음)에 적는다. 적지 않으면 관리자가 아닌 사람에게 403이다(`menuFilter`). 메뉴를 켜고 끄는 규칙은 0009에 있다.
- 필터 목록과 순서는 한 곳에서 관리하고, 필터를 추가해도 `main.ts`는 고치지 않는다.
- 라우트를 등록하지 않으면 빌드는 성공하지만 404가 난다.
- 필터는 `src/api/filter/` 아래 역할별 폴더(`auth/` 등)에, 필터를 실행하는 `filterChain.ts`는 `src/api/filter/` 바로 아래에 둔다. 모든 API에 적용할 필터는 `src/config/filterConfig.ts`에, 로그인이 필요한 API에 적용할 필터는 `src/config/securityConfig.ts`에 둔다.
- 에러 응답은 `src/api/advice/errorAdvice.ts`에서만 만든다(Spring의 `@RestControllerAdvice` 역할). 필터와 controller는 에러를 던지기만 한다. `DomainError` 400, `UnauthenticatedError` 401, `ForbiddenError` 403, `NotFoundError` 404, 그 외 500. 응답은 `{ status, data: { code, message } }`이고, 500의 내용은 로그에만 남긴다.
- 인증 필터는 AccessToken의 계정을 `context.account`에 담는다. secure API의 controller는 이 값을 쓰고, client가 보낸 메일이나 번호로 로그인한 사람을 판단하지 않는다.

### client: MVVM

- **View**: 렌더링과 이벤트 연결만 한다. `api`나 Model을 직접 호출하지 않고, 비즈니스 로직을 두지 않는다.
- **ViewModel**: View에 필요한 상태와 동작을 제공한다. 한 화면에서만 쓰는 상태는 커스텀 훅 안의 `useState`, 여러 화면이 공유하는 상태는 Zustand store에 둔다. store 값은 selector로 하나씩 꺼낸다(`useXxxStore((s) => s.value)`).
- **Model**: 도메인 타입과 서버 통신을 담당한다. React에 의존하지 않는다.
- 의존 방향은 `View → ViewModel → Model → api` 한 방향이다.
- 폴더는 역할별로 나누고 그 안을 도메인별로 나눈다. (예: `client/src/pages/auth/login/LoginPage.tsx`, `client/src/store/auth/authStore.ts`)

  ```
  client/src/
    main.tsx
    App.tsx       <AppRoutes /> 하나만 그린다
    routes/       로그인 상태와 고른 메뉴로 화면을 정한다
    layouts/      MainLayout, AdminLayout, AuthLayout. 레이아웃의 조각(Header, MenuTabs, Content)은 layouts/components/
    components/   두 도메인 이상이 쓰는 컴포넌트
    hooks/        두 도메인 이상이 쓰는 훅 (필요할 때 만든다)
    pages/        화면. <도메인>/<화면>/XxxPage.tsx
    store/        Zustand store. 공통은 바로 아래, 나머지는 <도메인>/
    model/        타입, 서버 통신, 계산 함수. 공통은 바로 아래, 나머지는 <도메인>/
    api/          google.script.run 호출, 토큰
  ```

  - 컴포넌트는 `components/`, `useXxx` 훅은 `hooks/`에 둔다. 어느 단계에서나 같고, 파일이 하나뿐이어도 폴더에 넣는다. 화면 폴더, `layouts/`, `routes/` 바로 아래에는 각각 페이지, 레이아웃, 라우트 파일만 둔다.
  - 어느 단계에 둘지는 쓰는 범위로 정한다. 쓰는 곳이 늘면 한 단계 위의 같은 이름 폴더로 옮긴다.
    - 두 도메인 이상: `src/components/`, `src/hooks/`
    - 한 도메인의 여러 화면: `pages/<도메인>/components/`, `pages/<도메인>/hooks/`
    - 한 화면: `pages/<도메인>/<화면>/components/`, `pages/<도메인>/<화면>/hooks/`
    - 한 컴포넌트: 그 컴포넌트를 폴더로 만들어 안에 둔다 (예: `components/UserFormDialog/UserFormDialog.tsx`, `components/UserFormDialog/hooks/useUserForm.ts`). 폴더는 한 단계까지만 만든다. 그 안의 하위 컴포넌트가 쓰는 훅은 바깥 컴포넌트의 `hooks/`에 둔다
  - 화면이 하나인 도메인은 `pages/<도메인>/XxxPage.tsx`로 둔다. 그 화면이 크면 내용별 폴더로 나누고, 그 안에도 `components/`, `hooks/`를 둔다 (예: `pages/recruit/`의 `posting/`, `applicant/`, `invitation/`).
  - 훅이나 컴포넌트가 아닌 도우미와 타입은 쓰는 파일 옆에 둔다.
  - 루트 `components/`는 store와 `model/`을 쓰지 않고 props로만 값을 받는다.
  - 내용 영역의 `<main>`과 바깥 여백은 `layouts/components/Content.tsx`가 맡는다. `pages/`의 화면은 `<main>`을 만들지 않고 내용만 그린다.
  - 화면은 라우터 라이브러리 없이 `store/navigationStore.ts`의 상태로 바꾼다.
- 로그인 토큰은 `client/src/api/`와 `client/src/model/auth/`에서만 다룬다. `api`가 토큰을 담고, 401이면 갱신해 한 번 다시 보낸다. 로그인 없이 부르는 API에만 `{ anonymous: true }`를 넘긴다.
- 스타일은 Tailwind 클래스를 `className`에 쓴다.

## 데이터 저장소: Google Sheets

Google 스프레드시트를 DB로 쓴다. 데이터는 **RAW 데이터**와 **정제 데이터** 두 종류로 나눈다.

| 구분 | 역할 | 앱(코드)의 쓰기 |
|---|---|---|
| RAW 데이터 | 원본. 외부(로컬 PC, NAS 등)의 Python 수집 프로그램이 정해진 시간에 Sheets로 올린다 | **절대 하지 않는다** (읽기만) |
| 정제 데이터 | RAW 데이터를 앱에서 쓰기 좋게 정리한 것 | 한다 |

- RAW 데이터 수집·업로드는 이 프로젝트 범위 밖이라 바꿀 수 없다. 이 프로젝트는 **Sheets와 GAS만으로** 해결한다.
- **RAW 데이터가 항상 옳다고 본다.** RAW에서 사라진 행은 그대로 소프트 삭제하고, 대량 삭제를 막는 별도 장치는 두지 않는다.
- RAW의 값은 **탭 이름과 헤더 이름**으로 찾는다. 열 순서에 의존하지 않는다. 필요한 탭이나 헤더가 없으면 반영하지 않고 로그를 남긴다.

### 공통 열

- 정제 데이터의 탭과 열 이름은 한글, 코드의 이름은 영문이다. 대응은 mapper의 `<도메인>_COLUMNS`에만 적는다. (예: `직원_id` ↔ `employee_id`)
- 정제 데이터의 각 탭에는 `등록시각`, `수정시각`, `삭제시각` 열이 있다(코드에서는 `created_at`, `updated_at`, `deleted_at`). RAW 데이터에는 없다.
- `*_at`은 언제 바뀌었는지 기록한다. 누가 바꿨는지는 기록하지 않는다.
- `updated_at`은 백엔드에서 **값이 실제로 바뀐 경우에만** 갱신한다. 동기화했지만 값이 같으면 갱신하지 않는다.
- **소프트 삭제의 기준은 `deleted_at`이다.** 값이 비어 있으면 유효한 행, 값이 있으면 삭제된 행이다. 행 자체는 지우지 않는다. `로그인_세션`과 `시스템_로그` 탭은 예외로, 공통 열 없이 행을 실제로 지운다. 관리자가 실행하는 동기화 초기화도 예외로, 사번이 있는 직원과 그 계정, 남는 직원이 받은 것이 아닌 면접관 초대의 행을 실제로 지운다(0003).
- 정제 데이터 조회 시 `deleted_at`이 있는 행은 기본적으로 제외한다.
- 날짜는 client로 보낼 때 문자열로 바꾼다(GAS 제약 참고).

### RAW → 정제 반영

- RAW 데이터가 바뀌면 감지해 정제 데이터에 반영한다.
  - RAW에 행이 생기면 정제 데이터에 **추가** (`created_at` 기록)
  - RAW의 행이 바뀌면 정제 데이터를 **수정** (`updated_at` 갱신)
  - RAW에서 행이 사라지면 정제 데이터를 **소프트 삭제** (`deleted_at` 기록)
  - 소프트 삭제된 행이 RAW에 다시 나타나면(재입사 등) 새 행을 만들지 않고 **복구**한다 (`deleted_at` 비움)
- 반영 결과는 로그로 남긴다. 반영하지 못한 불완전한 행(키 없음 등)도 로그에 데이터를 남긴다.
- 변경 감지는 GAS 안에서만 한다. RAW는 사람이 아니라 Python이 API로 올리므로 **편집 트리거·변경 트리거는 실행되지 않는다**(GAS 트리거는 스크립트·API로 바뀐 내용을 감지하지 않음).
- 반영은 **시간 기반 트리거**(자동)와 **수동 실행**(관리자가 즉시 실행) 두 가지로 한다. 둘 다 같은 반영 로직(service)을 호출하고, 동시에 실행되지 않게 한다.
- 업로드 도중에 반영하지 않도록, 업로드가 끝난 뒤 **어느 정도 지연을 두고** 반영한다.
- 시트 읽기·쓰기는 repository에서만 한다. RAW 데이터용 repository에는 쓰기 메서드를 만들지 않는다.
- 반영 로직은 service에 두고, 트리거로 실행되는 함수는 `src/main.ts`와 `gasFunctions`에 등록한다.

### 시트 위치

- RAW와 정제 데이터는 **서로 다른 스프레드시트**에 있다.
- 스프레드시트 ID 등 시트 위치는 **GAS 스크립트 속성**(`PropertiesService.getScriptProperties()`)에 두고 코드에 직접 적지 않는다. 속성 이름은 정제 데이터 `CLEANED_DATA_SHEETS`, RAW 데이터 `RAW_DATA_SHEETS`이다. 관리자가 화면에서 바꾸는 시스템 설정은 `SYS_SET_`으로 시작한다(예: `SYS_SET_LOG_DEBUG`). 스크립트 속성은 repository와 `common/sheet/`에서만 읽는다.
- 개인용 GAS 프로젝트에서 확인하려면 스크립트 속성을 직접 추가해야 한다.

### 아직 정하지 않은 것

변경 감지·반영 방법의 세부 사항, 키, 이름 규칙 등은 아직 정하지 않았다. 목록은 `docs/decisions.md`의 Sheets 항목에 있다. 필요해지면 임의로 정하지 말고 제안한 뒤 기록한다.

## GAS 제약

- server에서 `async/await`, Promise를 쓰지 않는다. `serverApi`는 Promise를 기다리지 않는다.
- `Date` 객체는 client로 보낼 수 없다. `toISOString()` 등으로 문자열로 바꿔 반환한다.
- `/projects/1`처럼 경로에 값을 넣을 수 없다. `params`(GET, DELETE, 값은 문자열)나 `data`(POST, PUT)로 전달한다.
- 트리거처럼 GAS가 직접 호출하는 함수는 `server/src/main.ts`에서 export하고 `server/vite.config.ts`의 `gasFunctions`에도 이름을 추가한다.
- `ApiRequest`/`ApiResponse` 타입은 `client/src/api/types.ts`와 `server/src/api/types.ts`에 각각 있다. 바꿀 때 둘 다 수정한다.
- 로컬 개발 서버(`npm run dev --prefix client`)에는 GAS가 없어서 API 호출은 `GAS 환경이 아닙니다` 에러가 난다. API 동작은 GAS에 올려서 확인한다.

# Dashboard - Abt Asia

React 화면과 TypeScript 서버 코드를 빌드해 Google Apps Script(GAS) 웹앱으로 배포하는 프로젝트입니다.

| 폴더 | 역할 | 빌드 결과 |
|---|---|---|
| `client/` | 프론트엔드 (React, Tailwind CSS, Zustand) | `dist/index.html` |
| `server/` | 백엔드 (GAS에서 실행되는 TypeScript) | `dist/Code.js` |

GAS에는 `dist/index.html`, `dist/Code.js`, `appsscript.json`만 올라갑니다.

```
화면 → store → api.get('/xxx') → google.script.run → serverApi → route → controller → service
└──────────── client ───────────┘                      └─────────────── server ───────────────┘
```

## 처음 clone할 때

아래 순서대로 한 번만 진행합니다.

### 1. Volta 설치

Node.js 버전은 [Volta](https://volta.sh)로 고정되어 있습니다. Volta만 설치하면 저장소 안에서 명령을 실행할 때 지정된 버전이 자동으로 사용됩니다.

> 버전은 이미 정해져 있으므로 `volta pin`을 실행하지 마세요. `package.json`이 바뀌어 다른 팀원의 버전까지 달라집니다.

### 2. clone

기준 브랜치는 `develop`입니다.

```bash
git clone -b develop https://github.com/mgjang8428/dashboard_abt_asia.git
cd dashboard_abt_asia
```

이미 `-b develop` 없이 clone했다면 `git switch develop`을 실행하면 됩니다. 이때 `-c`를 붙이면 GitHub의 `develop`과 상관없는 새 브랜치가 만들어지므로 주의하세요.

에디터에서는 `client`나 `server`가 아닌 **루트 폴더를 여는 것을 권장합니다.** 패키지 설치와 GAS 업로드 명령을 루트에서 실행하기 때문입니다.

### 3. Node.js 버전 확인

```bash
node -v
```

루트 `package.json`의 `volta`에 적힌 버전과 같아야 합니다. 다르면 Volta 설치 후 터미널을 다시 열어보세요.

### 4. 패키지 설치

루트, client, server에 각각 설치합니다. 루트에서 실행하세요.

```bash
npm ci
npm ci --prefix client
npm ci --prefix server
```

### 5. 화면 확인

```bash
npm run dev --prefix client
```

터미널에 나온 주소를 열어 화면이 보이면 정상입니다. 로컬에는 GAS가 없어서 API를 호출하면 `GAS 환경이 아닙니다` 에러가 납니다.

### 6. 개인용 GAS 프로젝트 연결

GAS에서 직접 확인하려면 필요합니다. 업로드하면 대상 프로젝트의 코드를 **통째로 덮어쓰므로** 각자 개인용 프로젝트를 만들어 사용합니다.

1. [Apps Script 설정](https://script.google.com/home/usersettings)에서 **Google Apps Script API**를 켭니다.
2. [script.google.com](https://script.google.com)에서 새 프로젝트를 만들고, **프로젝트 설정**에서 **스크립트 ID**를 복사합니다.
3. 루트에서 설정 파일을 만들고 `scriptId`에 붙여넣습니다.

   ```bash
   cp .clasp.json.example .clasp.json
   ```

4. 프로젝트를 만든 Google 계정으로 로그인합니다.

   ```bash
   npx clasp login
   ```

`.clasp.json`과 로그인 정보가 담긴 `.clasprc.json`은 커밋하지 않습니다.

설정이 끝나면 [브랜치 작업 방법](#브랜치-작업-방법)에 따라 작업을 시작하고, GAS에서 확인할 때는 [로컬에서 GAS로 직접 올리기](#로컬에서-gas로-직접-올리기)를 따릅니다.

## 브랜치 작업 방법

`main`과 `develop`에는 직접 push하지 않습니다. 작업마다 **새 브랜치를 만들고 Pull Request(PR)로 합칩니다.**

| 브랜치 | 용도 |
|---|---|
| `main` | 운영 기준 |
| `develop` | 개발 기준. PR이 합쳐지면 테스트 웹앱에 자동 배포 |
| `feature/<작업 이름>` | 개인 작업 (예: `feature/project-list`) |

1. 최신 `develop`에서 새 브랜치를 만듭니다.

   ```bash
   git switch develop
   git pull
   git switch -c feature/<작업 이름>
   ```

2. 작업한 뒤 코드 검사와 빌드가 성공하는지 확인하고 커밋합니다.

   ```bash
   npm run lint --prefix client
   npm run build --prefix client
   npm run build --prefix server
   npm test --prefix client
   npm test --prefix server
   ```

3. 브랜치를 push합니다.

   ```bash
   git push -u origin feature/<작업 이름>
   ```

4. GitHub에서 PR을 만듭니다. 합칠 대상(base)은 **`develop`** 으로 선택합니다.

## client 작업

```bash
cd client
npm run dev     # 개발 서버
npm run lint    # 코드 검사
npm run build   # 타입 검사 + 빌드
npm test        # 테스트 (Vitest)
```

> 개발 서버에는 GAS가 없어서 API를 호출하면 `GAS 환경이 아닙니다` 에러가 나서 "불러오지 못했습니다" 화면이 보입니다. API까지 확인하려면 [GAS에 올려야](#로컬에서-gas로-직접-올리기) 합니다.

| 위치 | 역할 |
|---|---|
| `src/App.tsx` | 로그인 상태에 따라 보여줄 화면을 고름 |
| `src/<기능>/view/` | 화면. 기능은 `auth`(로그인), `main`(로그인 후 화면) |
| `src/<기능>/viewmodel/` | 화면에 필요한 상태와 동작 |
| `src/<기능>/model/` | 타입과 서버 통신. React를 쓰지 않음 |
| `src/api/` | 서버 호출. `google.script`는 `gas.ts`를 통해서만 사용 |
| `src/api/tokenStore.ts` | 로그인 토큰 보관. View와 ViewModel에서 직접 쓰지 않음 |
| `src/index.css` | 태그 기본 스타일. `className`의 Tailwind 클래스가 우선 |
| `test/` | 테스트. `src/`와 같은 폴더 구조 |

### API 호출

```ts
import { api } from './api/api.ts'

const res = await api.get<Project[]>('/projects', { status: 'active' })
await api.post<Project>('/projects', { name: '신규' })
await api.put<Project>('/projects', { id: '1', name: '수정' })
await api.delete('/projects', { id: '1' })
```

- `<Project>`는 응답 `data`의 타입입니다.
- `get`, `delete`의 두 번째 인자는 `params`(값은 모두 문자열), `post`, `put`은 `data`로 전달됩니다.
- `status`가 200번대가 아니면 `ApiError`가 발생하므로 `try/catch`나 `.catch()`로 처리합니다. `error.status`와 `error.code`로 종류를 구분하고, 화면에는 `error.message`를 보여줍니다.
- 로그인 토큰은 자동으로 담기고, 만료되면 갱신한 뒤 다시 보냅니다. 로그인 없이 부르는 API는 마지막 인자로 `{ anonymous: true }`를 넘깁니다.

### 상태 관리

한 컴포넌트에서만 쓰는 값은 `useState`, 여러 화면이 함께 쓰는 값은 `<기능>/viewmodel/xxxStore.ts`에 둡니다.

store의 값은 하나씩 꺼내 씁니다.

```ts
const message = useXxxStore((state) => state.message)
```

## server 작업

```bash
cd server
npm run build   # 타입 검사 + 빌드
npm test        # 테스트 (Vitest)
```

테스트는 `test/` 폴더에 `src/`와 같은 폴더 구조로 둡니다. (예: `src/domain/account/service/accountService.ts` → `test/domain/account/service/accountService.test.ts`)

> `dev`와 `preview` 스크립트는 나중에 로컬 mock을 만들 때를 위해 남겨둔 것으로, 지금은 사용하지 않습니다. 동작은 [GAS에 올려서](#로컬에서-gas로-직접-올리기) 확인합니다.

| 위치 | 역할 |
|---|---|
| `src/main.ts` | GAS 진입점 (`doGet`, `serverApi`). API를 추가할 때 수정하지 않음 |
| `src/config/container.ts` | Awilix 컨테이너. mapper, repository, service를 등록하고 연결 |
| `src/config/filterConfig.ts` | 모든 API에 적용할 필터 목록과 순서 |
| `src/config/securityConfig.ts` | 로그인 없이 열어 둘 API 목록, 로그인이 필요한 API에 적용할 필터 |
| `src/api/filter/` | API 요청의 앞단·뒷단 공통 처리. `filterChain.ts`가 필터를 순서대로 실행하고, 필터는 역할별 폴더에 둠 (`auth/` 인증) |
| `src/api/advice/` | 필터와 controller에서 난 에러를 응답으로 변환 |
| `src/api/route/` | 경로와 controller 연결 |
| `src/api/controller/` | 요청 값 확인, `{ status, data }` 응답 생성 |
| `src/api/dto/` | API로 주고받는 값 (`LoginRequest`, `MeResponse` 등)과 변환 |
| `src/trigger/` | 시간 트리거 등 API가 아닌 진입점 (아직 없음) |
| `src/domain/<도메인>/service/` | 실제 동작. 데이터만 반환. 도메인은 `account`, `user`, `auth` |
| `src/domain/<도메인>/repository/` | 도메인 데이터 조회·저장. GAS API는 repository와 `common/sheet/`, `common/lock/`에서만 사용 |
| `src/domain/<도메인>/repository/mapper/` | 시트 행과 엔티티 사이의 변환, 헤더 목록. repository에서만 사용 |
| `src/domain/<도메인>/dto/` | service가 주고받는 값 (`CreateUserCommand`, `UserResult` 등). 엔티티는 service 밖으로 나가지 않음 |
| `src/domain/<도메인>/entity/` | 도메인 모델과 규칙을 담은 클래스 |
| `src/common/sheet/` | repository가 쓰는 시트 도구. `sheetClient.ts`는 시트 읽기·쓰기, `sheetFormat.ts`는 시트 값 변환과 번호 계산 |
| `src/common/lock/` | service가 쓰는 잠금 |
| `src/common/` | 그 외 여러 곳에서 함께 쓰는 것 (날짜 형식, 에러, 동기화 로그) |
| `test/` | 테스트. `src/`와 같은 폴더 구조. 가짜 시트와 잠금은 `test/support/` |

### API 추가 순서

`GET /projects`를 추가하는 예시입니다.

1. `domain/project/service/projectService.ts`

   ```ts
   export class ProjectService {
       findAll() {
           return [{ id: '1', name: '샘플' }]
       }
   }
   ```

   다른 service나 repository가 필요하면 생성자에서 `constructor({ projectRepository }: ProjectServiceDeps)`처럼 받습니다. 이름은 컨테이너에 등록한 이름과 같아야 합니다.

   엔티티가 있으면 그대로 돌려주지 않고 `domain/project/dto/projectDto.ts`의 `ProjectResult`로 바꿔 돌려줍니다. API로 보낼 값은 `api/dto/projectDto.ts`의 `ProjectResponse`로 고릅니다. 이름 규칙은 `CLAUDE.md`의 DTO 항목에 있습니다.

2. `config/container.ts`에 등록

   ```ts
   export interface Cradle {
       // ...
       projectService: ProjectService
   }

   // register({ ... }) 안에
   projectService: asClass(ProjectService).singleton(),
   ```

3. `api/controller/projectController.ts`

   ```ts
   import { container } from '../../config/container.ts'
   import type { Handler } from '../types.ts'

   export const list: Handler = () => {
       return { status: 200, data: container.cradle.projectService.findAll() }
   }
   ```

4. `api/route/projectRoute.ts`

   ```ts
   import * as projectController from '../controller/projectController.ts'
   import type { Routes } from '../types.ts'

   export const projectRoutes: Routes = {
       'GET /projects': projectController.list,
   }
   ```

5. `api/route/index.ts`에 등록 (**빠뜨리면 빌드는 성공하지만 404가 납니다**)

   ```ts
   export const routes: Routes = {
       ...projectRoutes,
   }
   ```

   등록한 API는 기본적으로 로그인이 필요합니다. 로그인 없이 열어 둘 API만 `config/securityConfig.ts`의 `anonymousRoutes`에도 적습니다. 로그인한 계정은 controller의 두 번째 인자인 `context.account`에 들어 있습니다.

에러는 controller에서 응답으로 만들지 않고 던집니다. `DomainError`는 400, `UnauthenticatedError`는 401, `ForbiddenError`는 403, `NotFoundError`는 404, 그 외는 500으로 바뀌고, 응답 `data`는 항상 `{ code, message }`입니다.

### 정제 데이터 시트 준비

server는 정제 데이터 스프레드시트를 읽고 씁니다. 탭과 헤더는 코드가 만들지 않으므로 직접 준비합니다.

1. GAS 편집기 **프로젝트 설정 > 스크립트 속성**에 아래를 추가합니다. 개인용 GAS 프로젝트도 같습니다.

   | 속성 | 값 |
   |---|---|
   | `CLEANED_DATA_SHEETS` | 정제 데이터 스프레드시트 ID (주소의 `/d/`와 `/edit` 사이) |

2. 스프레드시트에 아래 탭을 만들고 1행에 헤더를 넣습니다. 이름은 정확히 같아야 하고, 열 순서는 달라도 됩니다.

   | 탭 | 1행 헤더 |
   |---|---|
   | `accounts` | `account_num`, `email`, `sub`, `created_at`, `updated_at`, `deleted_at` |
   | `users` | `user_num`, `account_num`, `employee_no`, `name`, `english_name`, `corporation`, `work_location`, `team`, `part`, `position`, `job`, `employment_type`, `group_joined_on`, `created_at`, `updated_at`, `deleted_at` |
   | `sessions` | `session_num`, `account_num`, `session_key`, `token_hash`, `previous_hash`, `rotated_at`, `created_at`, `expires_at` |
   | `sequences` | `table`, `last_num` |
   | `keys` | `table`, `column`, `key`, `references` |

   `sequences`에는 2행부터 `accounts`와 `0`, `users`와 `0`, `sessions`와 `0`을 한 행씩 넣습니다. 코드가 마지막으로 매긴 번호를 여기에 적습니다. 이미 데이터가 있어도 코드가 탭의 최대 번호와 비교하므로 `0`으로 두면 됩니다.

   `keys`에는 각 탭의 PK와 FK를 한 행씩 적습니다. 사람이 보는 용도라 코드는 읽지 않습니다. 키가 바뀌면 직접 고칩니다.

   | table | column | key | references |
   |---|---|---|---|
   | `accounts` | `account_num` | `PK` | |
   | `users` | `user_num` | `PK` | |
   | `users` | `account_num` | `FK` | `accounts.account_num` |
   | `sessions` | `session_num` | `PK` | |
   | `sessions` | `account_num` | `FK` | `accounts.account_num` |
   | `sequences` | `table` | `PK` | |

   헤더를 한 셀(A1)에 쉼표로 이어 붙여넣고 **데이터 > 텍스트를 열로 분할**을 쓰면 빠릅니다.

3. `accounts`, `users`, `sessions`, `sequences` 탭은 전체를 선택하고 **서식 > 숫자 > 일반 텍스트**로 바꿉니다. 사번 앞자리 0이나 날짜 문자열이 시트에서 자동 변환되지 않게 하기 위해서입니다. (코드도 쓸 때 텍스트 서식을 지정합니다)

- 헤더가 빠지면 `'accounts' 탭에 헤더가 없습니다: ...` 에러가 납니다.
- 데이터는 지우지 않고 `deleted_at`에 시각을 넣어 소프트 삭제합니다. 시트에서 행을 직접 지우지 마세요. `sessions`만 예외로, 만료되거나 로그아웃한 행을 코드가 실제로 지웁니다.

### 주의할 점

- 트리거처럼 GAS가 직접 호출하는 함수를 추가할 때는 `src/main.ts`에서 export하고 `server/vite.config.ts`의 `gasFunctions`에도 이름을 넣습니다. 빠뜨리면 GAS에서 함수를 찾지 못합니다.
- `Date` 객체는 client로 보낼 수 없습니다. `toISOString()` 등으로 문자열로 바꿔 반환합니다.
- `async/await`를 쓰지 않습니다. `serverApi`는 Promise를 기다리지 않습니다.
- `/projects/1`처럼 주소에 값을 넣을 수 없습니다. `params`나 `data`로 전달합니다.
- `ApiRequest`, `ApiResponse`는 `client/src/api/types.ts`와 `server/src/api/types.ts`에 각각 있으므로 바꿀 때 함께 수정합니다.

## 로컬에서 GAS로 직접 올리기

먼저 [개인용 GAS 프로젝트를 연결](#6-개인용-gas-프로젝트-연결)해야 합니다.

### 올리기

프로젝트 루트에서 실행합니다. client 빌드가 `dist`를 비우므로 **반드시 client를 먼저** 빌드합니다.

```bash
npm run build --prefix client
npm run build --prefix server
npx clasp push --force
```

### 확인하기

1. `npx clasp open-script`로 GAS 편집기를 엽니다.
2. **배포 > 테스트 배포**에서 웹 앱 URL(`/dev`로 끝남)을 엽니다.
3. 화면이 보이면 정상입니다.

`/dev` 주소는 항상 마지막으로 올린 코드를 보여주므로, 이후에는 다시 올리고 새로고침만 하면 됩니다.

### 문제가 생기면

| 증상 | 확인할 것 |
|---|---|
| `doGet` 함수를 찾을 수 없음 | `dist/Code.js`가 있는지 확인하고 client, server 순서로 다시 빌드 |
| `404`, `없는 API입니다: GET /xxx` | `server/src/api/route/index.ts`에 등록했는지, 경로가 같은지 확인 |
| 수정한 내용이 보이지 않음 | 빌드 후 `clasp push`를 했는지, `/dev` 주소인지 확인 |
| `clasp push` 권한 오류 | Apps Script API를 켰는지, 로그인한 계정이 스크립트 소유자인지 확인 |

## 자동 배포

PR이 합쳐져 `develop`이 갱신되면 GitHub Actions가 빌드해서 테스트 웹앱에 배포합니다(`.github/workflows/deploy-test.yml`). 결과는 GitHub 저장소의 **Actions** 탭에서 확인합니다.

배포에는 GitHub 저장소의 `test` environment에 등록된 아래 secret을 사용합니다.

| 이름 | 내용 |
|---|---|
| `CLASPRC_JSON` | 배포 계정으로 `clasp login`한 뒤 생긴 `~/.clasprc.json`의 내용 |
| `CLASP_SCRIPT_ID` | 테스트용 GAS 프로젝트의 스크립트 ID |
| `CLASP_DEPLOYMENT_ID` | 갱신할 웹앱 배포의 ID |

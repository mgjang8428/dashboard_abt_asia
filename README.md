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
| `develop` | 개발 기준. PR이 합쳐지면 develop 웹앱에 자동 배포 |
| `feature/[이름]/[기능명]` | 개인 작업 (예: `feature/jmg/project-list`). `[이름]`은 `jmg`, `kjw`, `pjh`, `yys` 중 자기 것. push하면 자기 GAS 웹앱에 자동 배포 ([내 배포 환경 추가하기](#내-배포-환경-추가하기)) |

1. 최신 `develop`에서 새 브랜치를 만듭니다.

   ```bash
   git switch develop
   git pull
   git switch -c feature/[이름]/[기능명]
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
   git push -u origin feature/[이름]/[기능명]
   ```

4. GitHub에서 PR을 만듭니다. 합칠 대상(base)은 **`develop`** 으로 선택하고, 자동으로 나오는 양식을 채웁니다.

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
| `src/App.tsx` | 시작 화면. `AppRoutes`만 그림 |
| `src/routes/` | 로그인 상태와 고른 메뉴에 따라 보여줄 화면을 고름 |
| `src/layouts/` | 화면의 틀. 머리글, 메뉴 탭, 내용 영역은 `layouts/components/` |
| `src/pages/<도메인>/` | 화면. 도메인은 `auth`(로그인), `dashboard`(대시보드), `recruit`(채용), `admin`(관리). 화면에서 쓰는 컴포넌트는 `components/`, 훅은 `hooks/`에 둠 |
| `src/components/` | 두 도메인 이상이 함께 쓰는 컴포넌트 |
| `src/store/<도메인>/` | 여러 화면이 함께 쓰는 상태와 동작 (Zustand). 고른 메뉴는 `store/navigationStore.ts` |
| `src/model/<도메인>/` | 타입, 서버 통신, 계산 함수. React를 쓰지 않음 |
| `src/api/` | 서버 호출. `google.script`는 `gas.ts`를 통해서만 사용 |
| `src/api/tokenStore.ts` | 로그인 토큰 보관. View와 ViewModel에서 직접 쓰지 않음 |
| `src/index.css` | 태그 기본 스타일. `className`의 Tailwind 클래스가 우선 |
| `test/` | 테스트. `src/`와 같은 폴더 구조 |

파일을 어느 폴더에 둘지 정하는 규칙은 [`CLAUDE.md`](CLAUDE.md)의 "client: MVVM"에 있습니다.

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

한 화면에서만 쓰는 값은 그 화면의 훅(`hooks/useXxx.ts`) 안에서 `useState`로, 여러 화면이 함께 쓰는 값은 `src/store/<도메인>/xxxStore.ts`에 둡니다.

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
| `src/config/securityConfig.ts` | 로그인 없이 열어 둘 API 목록, API와 메뉴의 연결, 로그인이 필요한 API에 적용할 필터 |
| `src/api/filter/` | API 요청의 앞단·뒷단 공통 처리. `filterChain.ts`가 필터를 순서대로 실행하고, 필터는 역할별 폴더에 둠 (`auth/` 인증) |
| `src/api/advice/` | 필터와 controller에서 난 에러를 응답으로 변환 |
| `src/api/route/` | 경로와 controller 연결 |
| `src/api/controller/` | 요청 값 확인, `{ status, data }` 응답 생성 |
| `src/api/dto/` | API로 주고받는 값 (`LoginRequest`, `MeResponse` 등)과 변환 |
| `src/trigger/` | 시간 트리거 등 API가 아닌 진입점 (아직 없음) |
| `src/domain/<도메인>/service/` | 실제 동작. 데이터만 반환. 도메인은 `account`, `applicant`, `auth`, `employee`, `invitation`, `log`, `posting`, `role`, `setting`, `sync` |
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

   등록한 API는 기본적으로 로그인이 필요합니다. 로그인 없이 열어 둘 API만 `config/securityConfig.ts`의 `anonymousRoutes`에도 적습니다. `/admin/` 밖의 API는 같은 파일의 `menuRoutes`(메뉴에 속함)나 `openRoutes`(메뉴와 상관없음)에도 적습니다. 적지 않으면 관리자만 쓸 수 있으므로, 관리자가 아닌 계정으로도 확인합니다. 로그인한 계정은 controller의 두 번째 인자인 `context.account`에 들어 있습니다.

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
   | `직원_계정` | `계정_id`, `직원_id`, `이메일`, `sub`, `상태`, `권한_id`, `등록시각`, `수정시각`, `삭제시각` |
   | `직원` | `직원_id`, `사번`, `성명`, `법인명`, `팀`, `파트`, `입사일`, `영어닉네임`, `직책`, `직무`, `구분`, `동기화_경고`, `등록시각`, `수정시각`, `삭제시각` |
   | `로그인_세션` | `세션_id`, `계정_id`, `세션키`, `토큰해시`, `이전해시`, `순환시각`, `생성시각`, `만료시각` |
   | `권한` | `권한_id`, `권한명`, `등록시각`, `수정시각`, `삭제시각` |
   | `시스템_로그` | `날짜`, `순번`, `DEBUG`, `INFO`, `WARN`, `ERROR`, `로그` |
   | `공고` | `공고_id`, `공고명`, `상태`, `링크`, `본문_html`, `등록시각`, `수정시각`, `삭제시각`, `직무` |
   | `지원자` | `지원자_id`, `이름`, `이메일`, `공고_id`, `지원일`, `현재_단계`, `단계_변경시각`, `면접_차수`, `경력_요약`, `포트폴리오_링크`, `이력서_링크`, `희망_연봉`, `메모`, `메모_수정시각`, `등록시각`, `수정시각`, `삭제시각`, `태그`, `원래_지원자_id`, `전화번호` |
   | `단계_이력` | `이력_id`, `지원자_id`, `단계`, `면접_차수`, `등록시각`, `수정시각`, `삭제시각` |
   | `면접관_초대` | `초대_id`, `공고_id`, `참여자_id`, `초대자_id`, `등록시각`, `수정시각`, `삭제시각` |
   | `동기화_실행` | `실행_id`, `종류`, `결과`, `추가`, `수정`, `삭제`, `복구`, `건너뜀`, `중복`, `메시지`, `시작시각`, `종료시각` |
   | `동기화_로그` | `실행_id`, `레벨`, `사번`, `내용`, `등록시각` |
   | `sequences` | `table`, `last_num` |
   | `keys` | `table`, `column`, `key`, `references` |

   `sequences`에는 2행부터 `직원_계정`과 `0`, `직원`과 `0`, `로그인_세션`과 `0`, `동기화_실행`과 `0`, `지원자`와 `0`, `단계_이력`과 `0`, `면접관_초대`와 `0`을 한 행씩 넣습니다. 코드가 마지막으로 매긴 번호를 여기에 적습니다. 이미 데이터가 있어도 코드가 탭의 최대 번호와 비교하므로 `0`으로 두면 됩니다.

   `시스템_로그`는 헤더만 넣습니다. `sequences`에는 넣지 않습니다. 탭이 없어도 앱은 동작하지만 로그가 저장되지 않습니다.

   `동기화_로그`도 헤더만 넣고 `sequences`에는 넣지 않습니다. 두 탭을 쓰는 방법은 [직원 데이터 동기화](#직원-데이터-동기화)에 있습니다.

   `권한`에는 `1` 관리자, `2` C레벨, `3` 일반을 한 행씩 넣습니다. 면접관은 권한이 아니라 공고마다 초대(`면접관_초대`)로 정합니다. `권한_id`가 `1`인 계정이 관리자이고, 관리자만 관리자 API(`/admin/`)를 쓸 수 있습니다.

   `공고`는 지금은 앱이 읽기만 하므로 `sequences`에 넣지 않고, 행은 시트에 직접 적습니다. `면접관_초대`는 채용 공고 화면에서 초대하면 한 행이 생기고, 취소하면 `삭제시각`이 적힙니다. `지원자`는 화면에서 등록하고, 이때 `단계_이력`에도 한 행이 생깁니다. `단계_이력`은 직접 적지 않습니다.

   - `공고_id`는 글자 그대로 비교합니다. 비어 있는 공고는 보이지 않고, 겹치면 첫 행만 씁니다. `본문_html`은 공고 내용을 볼 때만 읽습니다. 비어 있어도 되지만 열은 있어야 합니다. `직무`는 지원자 상세에 보여주고, 비어 있으면 그 줄이 나오지 않습니다. 이 열도 꼭 있어야 합니다.
   - `지원자_id`, `초대_id`, `참여자_id`(초대받은 사람의 `직원_id`), `초대자_id`(초대한 사람의 `직원_id`)는 숫자여야 합니다. 비어 있거나 숫자가 아니면 그 행은 건너뜁니다.
   - `현재_단계`는 `불합격`, `서류접수`, `면접요청`, `면접완료`, `입사프로세스` 중 하나입니다. 다른 값이면 보드에 나오지 않습니다.
   - `단계_변경시각`은 `2026-01-31` 또는 `2026-01-31T09:00:00+09:00` 형식으로 적습니다. 다른 형식이면 며칠째를 계산하지 않습니다.
   - `지원일`은 `2026-01-31` 형식으로 적습니다.
   - 공고의 `상태`는 `진행` 또는 `마감`입니다. 목록에서 진행 공고가 위에 나옵니다.
   - 링크는 `https://`나 `http://`로 시작해야 화면에 보냅니다.
   - `이메일`과 `전화번호`는 관리자에게만 보입니다. 시트에서는 비어 있어도 되지만, 화면에서 등록하거나 정보를 고칠 때는 둘 다 적어야 합니다. `전화번호`는 앞자리 0이 사라지지 않게 일반 텍스트 서식으로 둡니다.
   - `태그`에는 지원자의 스킬을 쉼표로 나눠 적습니다(예: `포토샵, 일본어`). 면접관에게도 보입니다. `원래_지원자_id`는 지난 지원자를 다른 공고에 추가하면 앱이 적으므로 직접 적지 않습니다. 세 열 모두 꼭 있어야 합니다.
   - 희망 연봉은 `희망_연봉`에만 적습니다. 숫자만 적으면 만원 단위이고(예: `4500`), `협의` 같은 글은 한 줄로 100자까지 적을 수 있습니다. `경력_요약`은 면접관에게도 보입니다.

   `keys`에는 각 탭의 PK와 FK를 한 행씩 적습니다. 사람이 보는 용도라 코드는 읽지 않습니다. 키가 바뀌면 직접 고칩니다.

   | table | column | key | references |
   |---|---|---|---|
   | `직원_계정` | `계정_id` | `PK` | |
   | `직원_계정` | `직원_id` | `FK` | `직원.직원_id` |
   | `직원_계정` | `권한_id` | `FK` | `권한.권한_id` |
   | `직원` | `직원_id` | `PK` | |
   | `권한` | `권한_id` | `PK` | |
   | `로그인_세션` | `세션_id` | `PK` | |
   | `로그인_세션` | `계정_id` | `FK` | `직원_계정.계정_id` |
   | `공고` | `공고_id` | `PK` | |
   | `지원자` | `지원자_id` | `PK` | |
   | `지원자` | `공고_id` | `FK` | `공고.공고_id` |
   | `단계_이력` | `이력_id` | `PK` | |
   | `단계_이력` | `지원자_id` | `FK` | `지원자.지원자_id` |
   | `면접관_초대` | `초대_id` | `PK` | |
   | `면접관_초대` | `공고_id` | `FK` | `공고.공고_id` |
   | `면접관_초대` | `참여자_id` | `FK` | `직원.직원_id` |
   | `면접관_초대` | `초대자_id` | `FK` | `직원.직원_id` |
   | `동기화_실행` | `실행_id` | `PK` | |
   | `동기화_로그` | `실행_id` | `FK` | `동기화_실행.실행_id` |
   | `sequences` | `table` | `PK` | |

   헤더를 한 셀(A1)에 쉼표로 이어 붙여넣고 **데이터 > 텍스트를 열로 분할**을 쓰면 빠릅니다.

3. `직원_계정`, `직원`, `로그인_세션`, `권한`, `시스템_로그`, `동기화_실행`, `동기화_로그`, `공고`, `지원자`, `단계_이력`, `면접관_초대`, `sequences` 탭은 전체를 선택하고 **서식 > 숫자 > 일반 텍스트**로 바꿉니다. 사번 앞자리 0이나 날짜 문자열이 시트에서 자동 변환되지 않게 하기 위해서입니다. (코드도 쓸 때 텍스트 서식을 지정합니다)

- 헤더가 빠지면 `'직원_계정' 탭에 헤더가 없습니다: ...` 에러가 납니다.
- 데이터는 지우지 않고 `삭제시각`에 시각을 넣어 소프트 삭제합니다. 시트에서 행을 직접 지우지 마세요. `로그인_세션`과 `시스템_로그`는 예외로 코드가 행을 실제로 지웁니다. 만료되거나 로그아웃한 세션, 30일이 지났거나 화면에서 삭제한 로그입니다. 관리자가 동기화를 초기화할 때도 직원, 계정, 면접관 초대의 행을 실제로 지웁니다.

### 직원 데이터 동기화

관리자가 웹앱의 **관리 > 직원 데이터 수동 동기화**에서 **지금 동기화**를 누르면 RAW 시트의 직원을 `직원`과 `직원_계정`에 반영합니다. RAW 시트는 읽기만 합니다. 자세한 규칙은 [명세 0003](docs/specs/0003_employee-sync.md)에 있습니다.

#### 준비

1. [정제 데이터 시트](#정제-데이터-시트-준비)에 `직원`의 모든 열, `동기화_실행`과 `동기화_로그` 탭, `sequences`의 `동기화_실행` 행이 있는지 확인합니다.
2. 실제 데이터를 넣기 전에 **정제 시트의 링크 공개를 끕니다.** 성명과 메일이 들어갑니다.
3. 웹앱을 배포한 계정에 RAW 스프레드시트의 **보기** 권한을 줍니다.
4. GAS 편집기 **프로젝트 설정 > 스크립트 속성**에 아래를 추가합니다.

   | 속성 | 필수 | 값 |
   |---|---|---|
   | `RAW_DATA_SHEETS` | 필수 | RAW 스프레드시트 ID (주소의 `/d/`와 `/edit` 사이) |
   | `RAW_EMPLOYEE_SHEET` | 선택 | 인사 명부 탭 이름. 없으면 `인사_명부` |
   | `RAW_RETIRED_EMPLOYEE_SHEET` | 선택 | 퇴사자명부 탭 이름. 없으면 `인사_퇴사자명부` |

   탭 이름이 기본값과 다를 때만 선택 속성을 넣습니다.

5. RAW의 두 탭은 1행이 헤더여야 하고, 열 순서는 달라도 됩니다. `사번`은 두 탭 모두 글자 셀이어야 합니다. 숫자 셀이면 앞자리 0이 사라져 같은 사람으로 찾지 못합니다.

   | 탭 | 필요한 헤더 |
   |---|---|
   | 인사 명부 | `사번`, `법인명`, `성명`, `영어닉네임`, `팀`, `파트`, `직책`, `직무`, `구분`, `그룹입사일`, `메일` |
   | 퇴사자명부 | `사번` |

#### 실행하기 전에 알아둘 것

- **인사 명부에 없는 직원은 소프트 삭제되고 계정도 차단됩니다.** 삭제 건수를 제한하는 장치가 없으므로, RAW 업로드가 끝났고 명부가 비어 있지 않은지 먼저 확인합니다. 실행한 관리자 본인은 명부에 없어도 삭제하지 않습니다.
- 새 직원과 재입사한 직원의 계정은 `차단`입니다. **사용자 관리**에서 `활성`으로 바꿔야 로그인할 수 있습니다.
- 시트에서 직원 정보나 메일을 직접 고쳐도 다음 동기화 때 명부 값으로 돌아갑니다. 임의 사용자는 바뀌지 않습니다.

#### 다시 실행하기

실패하거나 중간에 끊겨도 원인을 고친 뒤 **지금 동기화**를 다시 누르면 됩니다. 매번 RAW와 처음부터 비교하므로 일부만 저장됐어도 이어서 맞춰지고, 이미 반영된 직원이 중복으로 추가되지 않습니다. 시트를 미리 되돌리거나 지울 필요는 없습니다.

| 상황 | 할 일 |
|---|---|
| 결과가 **실패** | 화면이나 실행 기록의 이유를 보고 고친 뒤 다시 실행 |
| 실패 이유에 "일부만 저장됐을 수 있습니다"가 있음 | 다시 실행 |
| 결과가 **중단됨** | 6분 안에 끝나지 않았거나 결과를 저장하지 못한 실행. 다시 실행 |
| "다른 작업이 진행 중입니다" | 잠시 뒤 다시 실행 |
| **건너뜀**이 있거나 두 시트의 직원 수가 다름 | 실행 기록을 눌러 `WARN` 로그의 행과 이유를 확인. 명부나 정제 시트를 고친 뒤 다시 실행 |
| `스크립트 속성 ...가 없습니다`, `RAW 스프레드시트에 ... 탭이 없습니다`, `... 탭에 헤더가 없습니다` | 위 준비 3~5번 확인 |
| 현황에 "RAW 시트를 읽지 못했습니다", 실행하면 "예상하지 못한 에러" | 배포 계정의 RAW 보기 권한과 `RAW_DATA_SHEETS` 확인. 자세한 내용은 GAS 실행 기록에 있음 |
| 동기화 화면을 불러오지 못하거나, 눌러도 실행 기록이 남지 않음 | `동기화_실행`, `동기화_로그` 탭과 헤더, `sequences`의 `동기화_실행` 행 확인 |

#### 초기화하기

같은 화면 맨 아래 **작업 주의 > 동기화 초기화**는 직원, 계정, 면접관 초대를 지우고 처음부터 다시 동기화할 때 씁니다. 경고 창에 `초기화`를 입력해야 실행됩니다.

- **되돌릴 수 없습니다.** 사번이 있는 직원과 그 계정의 행을 시트에서 실제로 지웁니다. 임의 사용자, 실행한 관리자 본인, 실행 기록과 로그, RAW 시트는 그대로 둡니다.
- 임의 사용자와 실행한 관리자 본인이 받은 것이 아닌 면접관 초대도 취소한 것까지 실제로 지웁니다. 건수는 경고 창에 나오고, 다시 동기화한 뒤 새로 초대해야 합니다.
- 초기화하려면 정제 시트에 `면접관_초대` 탭과 헤더가 있어야 합니다. 없으면 아무것도 지우지 않고 에러가 납니다.
- 다른 관리자도 직원이면 지워지고, 지워진 사람은 바로 앱을 쓸 수 없습니다.
- 다시 동기화하면 계정은 모두 `차단`, `일반`입니다. 예전 상태와 권한은 돌아오지 않습니다.
- 직원 번호(`직원_id`)는 남은 직원과 계정이 쓰는 번호, 남은 초대의 초대자 번호 다음부터 다시 매기고, 계정 번호(`계정_id`)는 이어서 매깁니다. `sequences`를 직접 고치지 마세요. 계정 번호를 다시 쓰면 지워진 사람이 다른 사람의 계정으로 로그인될 수 있습니다.
- 초기화하는 동안에는 정제 시트를 편집하지 마세요. 행이 밀리면 다른 행이 지워질 수 있습니다.
- 번호가 잘못되거나 겹치는 행이 있으면 아무것도 지우지 않고 위치를 알려줍니다. 고친 뒤 다시 실행합니다. `초대_id`가 겹치는 것은 막지 않습니다.
- 중간에 실패하면 다시 초기화합니다.

### Google 로그인 준비

로그인은 Google OAuth 2.0을 씁니다. GAS 프로젝트마다 웹앱 주소가 다르므로 **프로젝트마다 한 번씩** 준비합니다. [정제 데이터 시트](#정제-데이터-시트-준비)를 먼저 준비하세요.

#### 1. 웹앱 주소 정하기

GAS 편집기 **배포 > 배포 관리**에서 웹앱 배포의 URL(`https://script.google.com/macros/s/.../exec`)을 복사합니다. 배포가 없으면 **배포 > 새 배포 > 웹 앱**으로 만듭니다. (실행: **나**, 액세스: **모든 사용자**)

> 코드를 다시 배포할 때는 항상 **기존 배포를 수정**합니다. 새 배포를 만들면 주소가 바뀌어 로그인이 안 됩니다.

#### 2. OAuth 클라이언트 만들기

[Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트를 고르거나 만든 뒤 진행합니다. 메뉴 이름은 조금 다를 수 있습니다.

1. **Google 인증 플랫폼**(OAuth 동의 화면)에서 앱 이름과 메일을 입력하고, 대상은 **외부**로 고릅니다.
2. 테스트 사용자는 추가하지 않아도 됩니다. 메일 같은 기본 정보만 요청하기 때문입니다. 누가 들어올 수 있는지는 `직원_계정` 탭으로 정합니다.
3. **클라이언트 > 클라이언트 만들기**에서 유형을 **웹 애플리케이션**으로 고릅니다.
4. **승인된 리디렉션 URI**에 1번의 웹앱 주소를 넣고 만듭니다. 승인된 JavaScript 원본은 비워 둡니다.
5. 클라이언트 ID와 보안 비밀번호를 복사합니다.

#### 3. 스크립트 속성 추가

GAS 편집기 **프로젝트 설정 > 스크립트 속성**에 추가합니다.

| 속성 | 값 |
|---|---|
| `GOOGLE_CLIENT_ID` | 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | 클라이언트 보안 비밀번호 |
| `GOOGLE_REDIRECT_URI` | 1번의 웹앱 주소. 승인된 리디렉션 URI와 한 글자도 다르지 않아야 함 |

> 보안 비밀번호는 **스크립트 속성에만** 둡니다. 저장소가 공개되어 있으므로 코드, 문서, 커밋, 채팅에 적지 않습니다.

#### 4. 권한 승인

웹앱은 배포한 계정의 권한으로 실행됩니다. 그 계정으로 한 번 승인해야 합니다.

1. 코드를 올린 뒤 편집기를 새로고침하고 `doGet`을 실행합니다.
2. 승인 창에서 **스프레드시트**와 **외부 서비스 연결**을 모두 허용합니다.
3. **배포 관리 > 기존 배포 수정 > 새 버전 > 배포**를 누릅니다.

필요한 권한은 `appsscript.json`의 `oauthScopes`에 있습니다. 새 권한이 필요한 GAS 기능을 쓰면 여기에도 추가하고 다시 승인합니다.

#### 5. 계정 등록

`직원_계정` 탭에 등록된 메일만 로그인할 수 있습니다.

**첫 관리자만** 아래처럼 시트에 직접 넣습니다. 그다음부터는 관리자가 웹앱의 **관리** 화면에서 사용자를 등록하고, 접근과 권한을 바꿉니다.

직원 한 명에 계정이 반드시 하나씩 있어야 하므로 두 탭에 함께 넣습니다.

먼저 `직원` 탭에 `직원_id`(겹치지 않는 다음 번호), `성명`, `등록시각`을 넣습니다. 직원이 아닌 임의 사용자는 `사번`을 비워 둡니다. 그다음 `직원_계정` 탭에 한 행을 넣습니다.

| 열 | 값 |
|---|---|
| `계정_id` | 이미 쓴 번호와 겹치지 않는 다음 번호. **비워 두거나 숫자가 아니면 그 행은 없는 것으로 보고, 고칠 때까지 관리 화면에서 등록할 수 없습니다** |
| `직원_id` | 위에서 넣은 직원의 번호. 비워 두면 안 되는 이유는 `계정_id`와 같음 |
| `이메일` | 로그인할 Google 계정의 메일 |
| `sub` | **비워 둠.** 첫 로그인 때 코드가 채움 |
| `상태` | `활성`. 다른 값이거나 비어 있으면 차단된 것으로 봄 |
| `권한_id` | `권한` 탭의 번호. 첫 관리자는 `1`. 비워 두면 안 되는 이유는 `계정_id`와 같음 |
| `등록시각` | 현재 시각 (예: `2026-01-31T09:00:00+09:00`) |
| `수정시각`, `삭제시각` | 비워 둠 |

- 접근을 막으려면 관리 화면에서 차단합니다. 시트에서 할 때는 행을 지우지 말고 `상태`를 `차단`으로 바꿉니다. 이미 로그인한 사람도 바로 막힙니다.

#### 로그인이 안 될 때

화면에 "불러오지 못했습니다"가 나오면 GAS 편집기 **실행** 메뉴에서 `serverApi`의 로그를 봅니다. 고친 뒤에는 "다시 시도"가 아니라 웹앱 주소를 새로 열어 로그인합니다.

| 증상 | 확인할 것 |
|---|---|
| Google 화면에 `redirect_uri_mismatch` | 승인된 리디렉션 URI, `GOOGLE_REDIRECT_URI`, 웹앱 주소가 모두 같은지 확인 |
| Google 화면에서 접근이 차단됨 | 동의 화면의 대상이 **외부**인지 확인. 그래도 막히면 **대상 > 테스트 사용자**에 메일을 추가 |
| "등록되지 않은 계정입니다" | `직원_계정`에 메일이 있는지, `삭제시각`이 비어 있는지, `sub`에 다른 값이 있는지, 번호 칸이 비었거나 숫자가 아닌지 확인 |
| 로그에 `... 행을 건너뜁니다` | 적힌 탭과 행의 번호 칸을 고침. 나머지 사람은 계속 쓸 수 있음. `직원_계정` 탭이면 그 행의 사람은 로그인할 수 없음. `직원` 탭이면 로그인은 되지만 관리 화면에 나오지 않으므로, 막으려면 시트에서 `직원_계정`의 `상태`를 `차단`으로 바꿈 |
| "차단된 계정입니다" | `직원_계정`의 `상태`가 정확히 `활성`인지 확인 |
| 로그에 `스크립트 속성 ...가 없습니다` | 3번의 속성과 `CLEANED_DATA_SHEETS`를 확인 |
| 로그에 `SpreadsheetApp.openById을(를) 호출할 수 있는 권한이 없습니다` | 아래 순서로 다시 승인 |

편집기에서는 시트가 열리는데 웹앱에서만 권한 에러가 나면, 예전 승인을 지우고 새로 받습니다.

1. 배포한 계정으로 [서드 파티 연결](https://myaccount.google.com/connections)을 열고 이 GAS 프로젝트의 연결을 삭제합니다. `clasp`은 지우지 않습니다. 지우면 자동 배포가 멈춥니다.
2. [4. 권한 승인](#4-권한-승인)을 다시 합니다.

### 이력서 읽기 준비

관리자가 지원자 등록·수정 창에서 이력서 PDF를 고르면 AI가 읽어 입력 칸을 채웁니다. AI는 Google Gemini와 Anthropic Claude 중에서 시스템 설정에서 고릅니다. 자세한 규칙은 명세 [0012](docs/specs/0012_resume-autofill.md)와 [0013](docs/specs/0013_ai-provider.md)에 있습니다. 준비하지 않으면 AI 기능만 꺼지고, 나머지 기능은 그대로 쓸 수 있습니다.

> **지금은 두 AI 모두 지어낸 이력서만 씁니다.** 실제 이력서는 인사팀이나 법무에 확인한 뒤에 씁니다. Gemini는 결제 계정에 연결된 유료 키로도 바꿔야 합니다. 무료 등급은 보낸 내용을 Google이 제품 개선에 쓰고 사람이 볼 수 있습니다.

1. 쓸 AI의 API 키를 만듭니다. 하나만 준비해도 됩니다.
   - Gemini: [Google AI Studio](https://aistudio.google.com/apikey)에서 만듭니다.
   - Claude: [Claude Console](https://platform.claude.com/)에서 만듭니다. 무료 등급이 없어 크레딧을 먼저 넣어야 합니다. claude.ai 계정과는 따로입니다.
2. GAS 편집기 **프로젝트 설정 > 스크립트 속성**에 추가합니다. GAS 프로젝트마다 한 번씩 넣습니다.

   | 속성 | 값 |
   |---|---|
   | `GEMINI_API_KEY` | Gemini API 키 |
   | `ANTHROPIC_API_KEY` | Claude API 키 |

3. 웹앱의 **관리 > 시스템 설정**에서 **이력서를 읽는 AI**를 고릅니다. 고르기 전에는 AI 기능이 꺼져 있습니다. 키가 없는 AI는 고를 수 없습니다.
4. 지어낸 이력서 PDF(20MB 이하)를 골라 칸이 채워지는지 봅니다.

키도 보안 비밀번호처럼 **스크립트 속성에만** 둡니다. 이력서 파일도 저장소에 올리지 않습니다. AI 기능을 잠시 멈추려면 시스템 설정의 **AI 기능 사용**을 끕니다.

| 화면의 안내 | 확인할 것 |
|---|---|
| "AI 기능이 비활성화되어 있습니다" | 시스템 설정에서 이유를 확인. 스위치가 꺼졌거나, AI를 고르지 않았거나, 고른 AI의 키가 없음 |
| "이력서 읽기를 아직 쓸 수 없습니다" | 고른 AI의 키가 맞는지 확인. `시스템_로그`에 `결제 필요 (402)`가 있으면 크레딧이나 결제 상태를 확인 |
| "사용하는 AI가 바뀌었습니다" | 창을 연 뒤에 설정이 바뀜. 창의 AI 이름을 확인하고 파일을 다시 고름 |
| "Gemini에서 결과를 받지 못했습니다", "Claude에서 결과를 받지 못했습니다" | 잠시 뒤 다시 시도. 계속되면 `시스템_로그`의 `이력서 읽기 실패` 뒤에 적힌 이유와 숫자를 확인. `한도 초과 (429)`는 사용 한도를 넘은 것이고, `요청 거부 (400)`이면 키와 크레딧도 확인 |

### 주의할 점

- 트리거처럼 GAS가 직접 호출하는 함수를 추가할 때는 `src/main.ts`에서 export하고 `server/vite.config.ts`의 `gasFunctions`에도 이름을 넣습니다. 빠뜨리면 GAS에서 함수를 찾지 못합니다.
- `Date` 객체는 client로 보낼 수 없습니다. `toISOString()` 등으로 문자열로 바꿔 반환합니다.
- `async/await`를 쓰지 않습니다. `serverApi`는 Promise를 기다리지 않습니다.
- `/projects/1`처럼 주소에 값을 넣을 수 없습니다. `params`나 `data`로 전달합니다.
- `ApiRequest`, `ApiResponse`는 `client/src/api/types.ts`와 `server/src/api/types.ts`에 각각 있으므로 바꿀 때 함께 수정합니다.

## 로컬에서 GAS로 직접 올리기

먼저 [개인용 GAS 프로젝트를 연결](#6-개인용-gas-프로젝트-연결)해야 합니다. 로그인까지 확인하려면 [Google 로그인 준비](#google-로그인-준비)도 해야 합니다. 로그인은 `/dev` 주소가 아니라 등록한 `/exec` 주소에서 확인합니다.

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

아래 브랜치에 push하면 GitHub Actions가 빌드해서 웹앱에 배포합니다. **push는 곧 배포입니다.** 결과는 GitHub 저장소의 **Actions** 탭에서 확인합니다.

| 브랜치 | 배포되는 때 | environment | 설정 파일 |
|---|---|---|---|
| `feature/jmg/**`, `refact/jmg/**` | 브랜치를 push할 때마다 | `feature` | `.github/workflows/deploy-feature-jmg.yml` |
| `feature/kjw/**` | 브랜치를 push할 때마다 | `feature-kjw` | `.github/workflows/deploy-feature-kjw.yml` |
| `feature/pjh/**` | 브랜치를 push할 때마다 | `feature-pjh` | `.github/workflows/deploy-feature-pjh.yml` |
| `feature/yys/**` | 브랜치를 push할 때마다 | `feature-yys` | `.github/workflows/deploy-feature-yys.yml` |
| `develop` | PR이 합쳐질 때 | `develop` | `.github/workflows/deploy-develop.yml` |

웹앱은 사람마다 하나입니다. 자기 브랜치가 여러 개면 **마지막에 push한 브랜치의 코드**만 남습니다. 배포 설정이 없는 이름의 브랜치는 push해도 배포되지 않습니다.

GitHub 저장소의 environment마다 아래 secret을 등록해 둡니다.

| 이름 | 내용 |
|---|---|
| `CLASPRC_JSON` | 배포 계정으로 `clasp login`한 뒤 생긴 `~/.clasprc.json`의 내용 |
| `CLASP_SCRIPT_ID` | 배포할 GAS 프로젝트의 스크립트 ID |
| `CLASP_DEPLOYMENT_ID` | 갱신할 웹앱 배포의 ID. 바꾸지 않으면 웹앱 주소가 그대로 유지됨 |

자동 배포는 권한 승인을 대신하지 않습니다. 새 권한이 추가됐으면 배포한 뒤 [4. 권한 승인](#4-권한-승인)을 합니다.

### 내 배포 환경 추가하기

사람마다 한 번만 합니다. `[이름]`은 자기 이름(예: `kjw`)으로 바꿉니다.

1. [개인용 GAS 프로젝트](#6-개인용-gas-프로젝트-연결), [정제 데이터 시트](#정제-데이터-시트-준비), [Google 로그인](#google-로그인-준비)을 준비합니다. 시트에는 실제 직원 정보 대신 가짜 데이터를 넣습니다.
2. 저장소 관리자가 GitHub에 `feature-[이름]` environment를 만듭니다. 배포할 수 있는 브랜치는 `feature/[이름]/*`로 제한합니다. 여기서는 `*` 하나가 `/`를 넘지 못하므로 `feature/**`나 `feature/*`로 적으면 배포가 거부됩니다.
3. 그 environment에 위 표의 secret 3개를 **자기 계정의 값으로** 등록합니다. 로그인 정보이므로 채팅이나 메일로 보내지 말고 관리자와 함께 직접 입력합니다.
4. `.github/workflows/deploy-feature-jmg.yml`을 `deploy-feature-[이름].yml`로 복사해 아래 네 곳을 바꿉니다.

   | 항목 | 값 |
   |---|---|
   | `name` | `Deploy to Apps Script (Feature - [이름])` |
   | `on.push.branches` | `feature/[이름]/**` |
   | `environment` | `feature-[이름]` |
   | 마지막 줄의 `--description` | `feature-[이름] ${{ github.sha }}` |

5. `feature/[이름]/...` 브랜치를 push하고 **Actions** 탭에서 배포를 확인합니다.

`jmg`는 먼저 만든 `feature` environment를 그대로 씁니다.

`develop`을 받은 뒤에는 [`docs/sheet-changes.md`](docs/sheet-changes.md)를 보고 새로 바뀐 탭과 열을 자기 시트에도 반영합니다.

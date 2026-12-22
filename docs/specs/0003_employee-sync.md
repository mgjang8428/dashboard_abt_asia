# 직원 수동 동기화와 관리자 화면

| 항목 | 내용 |
|---|---|
| 상태 | 초안 |
| 작성일 | 2026-12-23 |
| 승인일 | |
| 브랜치 | `feature/employee-sync` (제안) |

> 상태가 **승인**이 된 뒤에 구현을 시작한다. 구현 중 명세와 다르게 해야 하면 이 문서를 먼저 고치고 다시 승인받는다.

## 1. 배경

- RAW 직원 데이터를 정제 데이터(`users`)로 옮기는 기능이 아직 없다.
- 자동 동기화는 준비할 것이 많고 결과를 확인하는 데 오래 걸린다. 먼저 관리자가 **직접 실행하고 결과를 바로 확인**해서 동기화가 제대로 되는지 검증한다. 자동 실행은 그다음 명세에서 같은 service를 불러 만든다.
- 쓰는 사람은 관리자다.

## 2. 요구사항

### 해야 하는 것

- [ ] 관리자만 관리자 화면과 관리자 API를 쓸 수 있다.
- [ ] 관리자가 버튼을 누르면 RAW 직원 데이터를 `users`에 추가·수정·소프트 삭제·복구로 반영한다.
- [ ] RAW는 탭 이름과 헤더 이름으로 읽고, 쓰지 않는다. 민감정보(주민번호, 계좌, 연락처, 주소 등)는 옮기지 않는다.
- [ ] 반영하지 못한 행은 건너뛰고 로그에 남긴다.
- [ ] 실행 기록과 로그를 정제 스프레드시트에 저장하고, 관리자 화면에서 확인한다.

### 하지 않는 것

- 자동 실행(시간 트리거), RAW 변경 감지, 업로드 중인지 확인
- 직원의 로그인 계정(`accounts`) 만들기·연결·차단. 동기화는 `users`만 바꾼다
- 화면에서 관리자 지정, 계정 관리
- 권한 4단계. 이번에는 관리자인지 아닌지만 구분한다
- 겸직 행 반영, 퇴사자·연봉·근태 등 다른 RAW 탭
- 대량 삭제 방지 장치 (RAW가 항상 옳다고 봄)
- 로그 자동 정리, 검색, 내려받기

## 3. 도메인 모델

### 관리자 구분

`accounts`에 `role` 열을 추가한다. `ADMIN`이면 관리자, 빈 값이면 일반이다. 그 외의 값은 일반으로 본다. 관리자는 시트에 직접 적는다. 권한 4단계 명세에서 값을 늘린다.

### 엔티티

**SyncRun** (`sync_runs` 탭): 동기화 한 번. 버튼을 누르면 `RUNNING`으로 먼저 저장하고, 끝나면 결과를 채운다. 실행 시간 제한 등으로 중간에 끊기면 `RUNNING`으로 남는다.

| 열 | 설명 |
|---|---|
| `run_num` | 실행 번호 (PK, `sequences`로 매김) |
| `sync` | 동기화 종류. 지금은 `employee`뿐 |
| `result` | `RUNNING` / `SUCCESS` / `FAILED` |
| `inserted`, `updated`, `deleted`, `restored`, `skipped` | 건수. `skipped`는 문제가 있어 반영하지 않은 RAW 행 수(겸직은 세지 않음) |
| `message` | 실패한 이유. 성공이면 빈 값 |
| `started_at`, `finished_at` | 시작, 종료 시각 |

**SyncLog** (`sync_logs` 탭): 실행 중에 남긴 기록 한 줄.

| 열 | 설명 |
|---|---|
| `run_num` | 실행 번호 (FK → `sync_runs.run_num`) |
| `level` | `INFO` / `WARN` / `ERROR` |
| `key` | 사번. 행과 상관없으면 빈 값 |
| `message` | 내용 |
| `created_at` | 시각 |

두 탭은 기록이라 `updated_at`, `deleted_at` 같은 공통 열을 두지 않는다.

### RAW와 `users`의 연결

| RAW 헤더 | `users` 열 |
|---|---|
| `사번` | `employee_no` (키) |
| `성명` | `name` |
| `영어닉네임` | `english_name` |
| `법인명` | `corporation` |
| `근무지` | `work_location` |
| `팀` | `team` |
| `파트` | `part` |
| `직책` | `position` |
| `직무` | `job` |
| `구분` | `employment_type` |
| `그룹입사일` | `group_joined_on` (날짜 셀은 `YYYY-MM-DD`로 바꿈) |
| `비고` | 옮기지 않음. 겸직 판단에만 씀 |

위 12개 헤더 중 하나라도 없으면 아무것도 반영하지 않고 실패한다. 나머지 열은 읽어도 쓰지 않고 로그에도 남기지 않는다.

### 도메인 규칙

**RAW 행 고르기**

- `비고`가 `겸직`인 행은 제외한다.
- 사번이나 성명이 없는 행은 건너뛰고 `WARN`을 남긴다.
- 같은 사번이 두 행 이상이면 그 사번의 행을 모두 건너뛰고 `WARN`을 남긴다.
- 사번은 있는데 건너뛴 직원은 `users`에서 수정도 삭제도 하지 않는다. RAW에 있는 사람이기 때문이다.

**반영**

| RAW | `users` | 처리 |
|---|---|---|
| 있음 | 없음 | 추가. `account_num`은 비움 |
| 있음 | 있음, 값이 다름 | 수정, `updated_at` 갱신 |
| 있음 | 있음, 값이 같음 | 그대로 |
| 있음 | 삭제됨 | 복구하고 값을 맞춤. 같은 사번으로 삭제된 행이 여러 개면 `user_num`이 가장 큰 행 |
| 없음 | 있음 | 소프트 삭제 |

- **사번이 없는 사용자(외부인 등)는 건드리지 않는다.**
- `account_num`은 동기화가 바꾸지 않는다. 소프트 삭제해도 계정은 그대로라 로그인은 계속된다.
- 시트에서 직원 정보를 직접 고쳐도 다음 동기화 때 RAW 값으로 돌아간다.
- RAW에 헤더만 있고 직원이 없으면 직원이 모두 소프트 삭제된다. 다시 채우고 실행하면 복구된다.

**로그**

- 추가, 수정, 삭제, 복구한 직원마다 `INFO` 한 줄. 수정은 바뀐 열 이름만 적고 값은 적지 않는다(예: `수정: team, position`).
- 건너뛴 행은 `WARN`. RAW 행 번호와 이유를 적고, 사번이 없으면 누구인지 알 수 있게 성명과 법인명도 적는다.
- 중단되면 `ERROR`. 탭·헤더 없음처럼 예상한 에러는 이유를 그대로 적고, 그 외에는 "예상하지 못한 에러"로 적고 자세한 내용은 GAS 실행 기록에 남긴다.

**실행**

1. `sync_runs`에 `RUNNING`으로 저장한다.
2. RAW를 읽는다. (잠금 밖)
3. 잠금을 걸고 `users`를 읽어 비교한 뒤, 바뀐 것만 **모아서 한 번에** 쓴다.
4. 로그와 결과를 저장한다. 실패해도 `FAILED`로 저장한다.

- 두 명이 동시에 누르면 뒤의 실행은 앞의 실행을 최대 10초 기다린다. 그 안에 끝나지 않으면 "다른 작업이 진행 중입니다"로 실패한다.
- 쓰는 도중에 끊겨도 다시 실행하면 RAW와 다시 비교해 맞춘다.

### 저장소

| 위치 | 내용 |
|---|---|
| 스크립트 속성 `RAW_DATA_SHEETS` | RAW 스프레드시트 ID |
| 스크립트 속성 `RAW_EMPLOYEE_SHEET` | RAW 직원 탭 이름. 개발용과 원본의 탭 이름이 달라서 속성으로 둔다 |
| 정제 스프레드시트 | `accounts`에 `role` 열, `sync_runs`, `sync_logs` 탭, `sequences`에 `sync_runs` 행 추가 |

```
sync_runs: run_num | sync | result | inserted | updated | deleted | restored | skipped | message | started_at | finished_at
sync_logs: run_num | level | key | message | created_at
```

탭과 헤더는 지금처럼 사람이 만든다. 새 Google 권한은 필요 없다(시트 권한은 이미 승인됨).

### server 구조

```
api/   controller/syncController.ts, dto/syncDto.ts, route/syncRoute.ts, filter/auth/adminFilter.ts
domain/sync/
  dto/          syncDto.ts
  entity/       syncRun.ts, rawEmployee.ts
  repository/   rawEmployeeRepository.ts(읽기만), syncRunRepository.ts, syncLogRepository.ts, mapper/
  service/      employeeSyncService.ts, syncRunService.ts
domain/user/    userService에 직원 일괄 반영 추가
common/sheet/   여러 행을 한 번에 추가·수정, RAW용 읽기 전용 접근
```

`employeeSyncService`는 `users`를 직접 쓰지 않고 `userService`를 부른다. 나중에 자동 실행을 만들면 트리거가 같은 `employeeSyncService`를 부른다.

## 4. API

| Method | URL | 요청 | 응답 `data` | 에러 |
|---|---|---|---|---|
| POST | `/admin/syncs` | `{ sync: 'employee' }` | 끝난 실행 한 건 (아래) | 400 모르는 `sync` |
| GET | `/admin/syncs` | | 최근 실행 50건, 최신순 | |
| GET | `/admin/syncs/logs` | `run_num` | `[{ level, key, message, created_at }]` | 400 잘못된 번호 |
| GET | `/me` | | 기존 값에 `role` 추가 (`'ADMIN'` 또는 `''`) | |

- 실행 한 건: `{ run_num, sync, result, inserted, updated, deleted, restored, skipped, message, started_at, finished_at }`
- 동기화가 실패해도 `POST`는 200이고 `result`가 `FAILED`다. 실행 자체는 기록됐기 때문이다.
- `/admin/`으로 시작하는 URL은 모두 관리자만 부를 수 있다. 로그인하지 않으면 401, 관리자가 아니면 403이다. URL로 구분하므로 관리자 API를 새로 만들 때 목록에 빠뜨릴 일이 없다.

## 5. 화면

- 머리글에 관리자에게만 **관리자** 버튼이 보인다. 누르면 관리자 화면으로 바뀌고, 로고를 누르면 처음 화면으로 돌아간다.
- **직원 동기화**: "지금 동기화" 버튼. 실행 중에는 버튼을 막고 진행 중임을 표시한다. 끝나면 결과와 건수를 보여주고 목록을 갱신한다.
- **실행 기록**: 시작 시각, 결과, 추가·수정·삭제·복구·건너뜀 건수, 걸린 시간. 한 건을 누르면 그 실행의 로그가 나온다.
- **로그**: 시각, 레벨, 사번, 내용. 레벨별로 골라 볼 수 있다.
- 빈 목록이면 "아직 실행한 기록이 없습니다", 불러오지 못하면 안내와 다시 시도 버튼을 보여준다.

## 6. 완료 기준

자동 테스트 (시트는 가짜)

- [ ] 관리자가 아니면 `/admin/` API는 403, 로그인하지 않으면 401이고 controller가 실행되지 않는다.
- [ ] RAW에만 있는 직원은 추가, 값이 다르면 수정, RAW에서 사라지면 소프트 삭제, 다시 나타나면 같은 행이 복구된다.
- [ ] 같은 RAW로 두 번 실행하면 두 번째는 건수가 모두 0이고 `users`가 바뀌지 않는다.
- [ ] RAW의 열 순서가 바뀌어도 결과가 같다.
- [ ] 사번이 없는 사용자와 `account_num`은 바뀌지 않는다.
- [ ] 겸직 행은 반영하지 않는다. 사번이나 성명이 없는 행, 중복 사번은 건너뛰고 `WARN`이 남으며, 그 직원의 기존 행은 그대로다.
- [ ] RAW 탭이나 헤더가 없으면 `users`는 그대로이고 `FAILED`와 이유가 남는다.
- [ ] `users`와 로그에 옮기지 않기로 한 열의 값이 없다.
- [ ] 직원 수가 늘어도 `users`를 읽고 쓰는 횟수가 행마다 늘어나지 않는다.
- [ ] RAW에 쓰는 코드가 없다.

feature 웹앱에서 직접 확인 (가짜 RAW 데이터)

- [ ] 관리자 계정에만 관리자 버튼이 보인다.
- [ ] 첫 실행에서 겸직과 건너뛴 행을 뺀 직원 수만큼 `users`에 추가된다.
- [ ] RAW 한 명의 팀을 바꾸고 실행하면 수정 1건, 행을 지우고 실행하면 삭제 1건, 되돌리고 실행하면 복구 1건이다. 화면의 건수와 로그가 시트와 맞는다.
- [ ] 사번과 그룹입사일이 `users`에서 텍스트로 보인다.

RAW를 바꾸는 확인은 사용자가 직접 한다.

## 7. 작업 단계

1. 관리자 구분: `accounts.role`, `/me`의 `role`, `/admin/` 필터 — 테스트
2. RAW 읽기와 `users` 일괄 반영 — 테스트
3. 실행 기록과 로그 저장, 동기화 service, API — 테스트
4. 관리자 화면 — 테스트, 화면 확인
5. 시트 준비(열·탭 추가)와 README 갱신
6. feature 웹앱에서 확인

`accounts`에 `role` 열이 없으면 로그인이 실패하므로, 배포하기 **전에** 5단계의 시트 준비를 끝낸다.

사람이 준비할 것: 스크립트 속성 `RAW_DATA_SHEETS`, `RAW_EMPLOYEE_SHEET` 입력, 배포 계정에 RAW 시트 보기 권한, 관리자의 `role`에 `ADMIN` 입력.

## 8. 자동 동기화 때 정할 것

이번에는 만들지 않는다. 이전 초안(커밋 `74471a9`의 `docs/specs/employee-sync.md`)에 자세한 내용이 있다.

- 트리거 간격, RAW 변경과 업로드 중인지 판단하는 방법 (파일 수정 시각을 읽으려면 Drive 권한이 새로 필요함)
- 자동·수동 실행 구분, 실패 알림
- 로그가 쌓일 때의 정리 방법과 보관 기간

## 9. 변경 이력

승인 후 바뀐 내용과 이유.

| 날짜 | 변경 내용 | 이유 |
|---|---|---|

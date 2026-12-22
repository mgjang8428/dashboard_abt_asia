# 계정·사용자 테이블

| 항목 | 내용 |
|---|---|
| 상태 | 구현 완료 |
| 작성일 | 2026-12-22 |
| 승인일 | 2026-12-22 |
| 브랜치 | `feature/account` |

> 상태가 **승인**이 된 뒤에 구현을 시작한다. 구현 중 명세와 다르게 해야 하면 이 문서를 먼저 고치고 다시 승인받는다.

## 1. 배경

Google 로그인과 RAW 직원 데이터 동기화를 만들기 전에, 그 결과를 담을 정제 데이터 테이블(`accounts`, `users`)과 이를 읽고 쓰는 server 코드를 먼저 만든다.

- `accounts`: 로그인 계정. 직원이 아니어도 관리자가 접근을 허용하면 계정이 생긴다.
- `users`: 사용자 정보. 직원이면 RAW 인사명부에서 온 정보가 들어간다.

## 2. 요구사항

### 해야 하는 것

- [x] 정제 스프레드시트에 `accounts`, `users` 탭의 구조를 정한다.
- [x] 두 탭을 읽고 쓰는 repository와 이를 쓰는 service를 만든다.
  - 계정: 번호·메일·sub로 조회, 생성, sub 저장, 소프트 삭제, 복구
  - 사용자: 번호·계정 번호로 조회, 생성, 수정, 소프트 삭제, 복구
- [x] 정제 스프레드시트 ID는 스크립트 속성 `CLEANED_DATA_SHEETS`에서 읽는다.
- [x] server에 Vitest를 도입해 도메인 규칙과 service를 로컬에서 테스트한다.
  - service는 메모리에 행을 두는 가짜 시트에 실제 repository를 연결해 테스트한다.
  - 헤더로 열 찾기, 행 ↔ 엔티티 변환처럼 시트 값(2차원 배열)을 다루는 로직은 `SpreadsheetApp` 호출과 분리해 테스트할 수 있게 만든다.

### 하지 않는 것

- Google 로그인, `sub` 얻기, 웹앱 실행 설정 변경
- RAW 직원 데이터 동기화, 트리거, 동기화 로그
- 권한(4단계)
- API(route, controller)와 client 화면
- 관리자의 계정 추가 화면
- GAS 확인용 함수, 실제 시트에서의 확인 (`SpreadsheetApp`을 직접 호출하는 부분은 이번에 테스트하지 않는다)
- GitHub Actions 배포 파일에 테스트 단계 추가
- client 테스트

## 3. 도메인 모델

### 엔티티

**Account** (`accounts` 탭)

| 열 | 타입 | 설명 |
|---|---|---|
| `account_num` | number | 계정 번호. 마지막 번호 + 1 |
| `email` | string | 로그인 메일. 소문자로 저장 |
| `sub` | string | Google 계정 고유 ID. 첫 로그인 전에는 빈 값 |
| 공통 열 3개 | | `created_at`, `updated_at`, `deleted_at` |

**User** (`users` 탭)

| 열 | 타입 | RAW 열 | 설명 |
|---|---|---|---|
| `user_num` | number | | 사용자 번호. 마지막 번호 + 1 |
| `account_num` | number | | 연결된 계정 번호. 계정이 없으면 빈 값 |
| `employee_no` | string | 사번 | 직원이 아니면 빈 값 |
| `name` | string | 성명 | |
| `english_name` | string | 영어닉네임 | |
| `corporation` | string | 법인명 | |
| `work_location` | string | 근무지 | |
| `team` | string | 팀 | |
| `part` | string | 파트 | |
| `position` | string | 직책 | |
| `job` | string | 직무 | |
| `employment_type` | string | 구분 | |
| `group_joined_on` | string | 그룹입사일 | `YYYY-MM-DD` |
| 공통 열 3개 | | | 위와 같음 |

### 도메인 규칙

- `account_num`, `user_num`은 `sequences` 탭의 `last_num`과 탭의 최대 번호(삭제된 행 포함) 중 큰 값 + 1로 만든다. 새 번호는 행을 저장하기 전에 `last_num`에 먼저 적는다. 시트에서 행을 직접 지워도 번호는 재사용하지 않는다. 동시에 만들 때 번호가 겹치지 않도록 잠금(`LockService`)을 건다.
- `email`은 삭제되지 않은 계정 사이에서 고유하다. 소문자로 바꿔 저장하고 비교한다.
- `sub`는 삭제되지 않은 계정 사이에서 고유하다. 한 번 저장하면 바꾸지 않는다.
- `account_num`은 삭제되지 않은 사용자 사이에서 고유하다(계정 1개 = 사용자 최대 1명).
- 사용자의 `account_num`은 삭제되지 않은 계정의 번호여야 한다(FK). 계정이 없으면 빈 값으로 둔다. 생성, 복구, `account_num`을 바꾸는 수정에서 확인한다.
- 계정을 삭제해도 연결된 사용자는 그대로 둔다. `account_num`도 지우지 않으며, 다른 값은 계속 수정할 수 있다.
- `employee_no`는 값이 있을 때 삭제되지 않은 사용자 사이에서 고유하다.
- `name`은 필수다.
- 조회는 `deleted_at`이 빈 행만 대상으로 한다. 복구는 `deleted_at`을 비우고 `updated_at`을 갱신한다.
- `updated_at`은 값이 실제로 바뀐 경우에만 갱신한다.
- 규칙을 어기는 요청은 저장하지 않고 에러를 낸다.

### 저장소

- 스프레드시트: 스크립트 속성 `CLEANED_DATA_SHEETS`
- 탭: `accounts`, `users`, `sequences` (이름은 코드 상수)
- 1행은 헤더, 2행부터 데이터. 값은 헤더 이름으로 찾는다.
- 탭과 헤더는 백엔드가 만들지 않는다. 사람이 아래 헤더대로 직접 만들고 관리한다. 탭이나 필요한 헤더가 없으면 에러를 낸다.
- 코드가 모르는 열(사람이 추가한 메모 등)의 값은 행을 수정해도 그대로 둔다.

```
accounts: account_num | email | sub | created_at | updated_at | deleted_at
users:    user_num | account_num | employee_no | name | english_name | corporation | work_location | team | part | position | job | employment_type | group_joined_on | created_at | updated_at | deleted_at
sequences: table | last_num
keys:      table | column | key | references
```

- `sequences`에는 `accounts`, `users` 행이 하나씩 있어야 하고 `last_num`은 0부터 시작한다. 행이 없으면 에러를 낸다.
- 키: PK는 `accounts.account_num`, `users.user_num`, `sequences.table`. FK는 `users.account_num` → `accounts.account_num`. `keys` 탭에 한 줄씩 적어 관리하고, 헤더 색(PK 노랑, FK 파랑)으로도 구분한다. `keys`는 사람이 보는 용도이고 코드는 읽지 않는다.

- `*_at`은 `2026-12-22T10:00:00+09:00` 형식 문자열로 저장한다.

## 4. API

없음. 이번 범위는 repository와 service까지다.

## 5. 화면

없음.

## 6. 완료 기준

모든 항목은 `npm test --prefix server`의 테스트로 확인한다. (마지막 두 항목 제외)

- [x] 계정을 만들면 `accounts`에 다음 번호, 소문자 메일, 빈 `sub`, `created_at`·`updated_at`이 기록된다.
- [x] 이미 있는 메일(대소문자 무시)로 계정을 만들면 에러가 나고 행이 추가되지 않는다.
- [x] 빈 `sub`에 값을 저장하면 `sub`와 `updated_at`이 기록된다. 이미 `sub`가 있으면 에러가 난다.
- [x] 메일, `sub`, 번호로 조회하면 삭제되지 않은 계정만 나온다.
- [x] 소프트 삭제하면 행은 남고 `deleted_at`이 기록된다. 복구하면 `deleted_at`이 비고 `updated_at`이 갱신된다.
- [x] 사용자를 만들면 `users`에 다음 번호와 값이 기록된다. `name`이 없거나, 이미 다른 사용자에 연결된 `account_num`이나 중복 `employee_no`면 에러가 난다.
- [x] 없거나 삭제된 계정의 `account_num`으로 사용자를 만들거나, 바꾸거나, 복구하면 에러가 나고 저장되지 않는다. 계정을 삭제해도 연결된 사용자는 그대로다.
- [x] 같은 값으로 사용자를 수정하면 `updated_at`이 바뀌지 않는다.
- [x] 헤더 행에 필요한 헤더가 없으면 에러 메시지에 빠진 헤더 이름이 나온다.
- [x] 헤더 순서가 바뀌어도 값을 올바르게 읽고 쓴다.
- [x] `npm run build --prefix server`가 성공한다.
- [x] 코드에 스프레드시트 ID가 없고, `SpreadsheetApp`·`PropertiesService`·`LockService`는 repository와 `common/sheet/`, `common/lock/`에서만 쓴다. (리뷰로 확인)

## 7. 작업 단계

1. Vitest 도입 (server `devDependencies`, `npm test` 스크립트) — 빈 테스트가 통과하는지 확인
2. 엔티티와 도메인 규칙 (`Account`, `User`, 번호·고유성 검사) — 테스트
3. 시트 값 변환 (헤더로 열 찾기, 행 ↔ 엔티티, 날짜 형식) — 테스트
4. `accounts` repository·service — service 테스트, 빌드
5. `users` repository·service — service 테스트, 빌드
6. README에 테스트 실행 방법, 스크립트 속성, 탭 준비 방법 추가

## 8. 변경 이력

| 날짜 | 변경 내용 | 이유 |
|---|---|---|
| 2026-12-22 | 공통 열에서 `created_by`, `updated_by`, `deleted_by`를 없앰 (6개 → 3개) | 관리하기 어렵고 과하다는 사용자 결정 |
| 2026-12-23 | service 테스트 방식을 가짜 repository에서 가짜 시트 + 실제 repository로 바꿈 | repository의 조회까지 함께 확인하기 위해 |
| 2026-12-23 | 코드가 모르는 열의 값은 수정해도 그대로 둔다는 규칙 추가 | 사람이 추가한 열의 값이 지워지지 않게 하기 위해 |
| 2026-12-23 | 정제 스프레드시트 ID의 스크립트 속성 이름을 `CLEANED_DATA_SHEETS`로 바꿈 | 사용자 결정 |
| 2026-12-23 | 마지막 번호를 적는 `sequences` 탭 추가, 번호 규칙 변경 | 시트에서 마지막 행을 직접 지우면 번호가 재사용되는 것을 막기 위해 |
| 2026-12-23 | PK·FK를 적는 `keys` 탭 추가 | 사용자 결정. 코드 동작은 바뀌지 않음 |
| 2026-12-23 | 사용자의 `account_num`이 실제 계정인지 확인하는 규칙과 완료 기준 추가. 계정을 삭제해도 사용자는 그대로 둠 | FK로 정했으므로 없는 계정에 연결되는 것을 막기 위해 |

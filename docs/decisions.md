# 결정 기록

개발하면서 함께 정한 것과 그 이유를 기록한다. 최신 항목을 위에 추가한다.
결정이 바뀌면 기존 항목을 지우지 않고 상태를 `변경됨`으로 바꾸고 새 항목을 추가한다.

## 형식

```
### YYYY-MM-DD 제목

- 상태: 결정 / 보류 / 변경됨
- 결정: 무엇을 정했는지
- 이유: 왜 그렇게 정했는지
- 대안: 검토했지만 고르지 않은 것 (있으면)
```

---

### 2026-12-24 사람마다 GAS와 정제 시트를 따로 씀

- 상태: 결정
- 결정: `feature/[이름]/**`를 push하면 그 사람의 GAS에 자동 배포하고, 그 사람의 정제 시트를 쓴다. 배포 설정은 `deploy-feature-[이름].yml`로 사람마다 둔다. `docs/`는 함께 관리한다. 명세는 작업자가 승인하고 `develop` PR에서 다시 확인하며, `구현 완료`인 명세를 바꿀 때는 한 번 더 확인받는다. 시트 구조 변경은 `docs/sheet-changes.md`에 적는다.
- 이유: 웹앱과 시트를 서로 덮어쓰지 않고, 시트가 여러 개여도 구조를 같게 유지하기 위해서.

### 2026-12-24 작업 브랜치 이름에 작업자를 넣음

- 상태: 결정
- 결정: 작업 브랜치는 `feature/[이름]/[기능명]`으로 만든다. `[이름]`은 `jmg`, `kjw`, `pjh`, `yys` 중 하나다. 합친 뒤에는 `feature-fin/[이름]/[기능명]`으로 바꾼다. `develop`에는 PR로만 합친다.
- 이유: 여러 명이 작업할 때 누구의 작업인지 브랜치 이름만 보고 알 수 있게 하기 위해서.

### 2026-12-24 시스템 설정의 스크립트 속성은 SYS_SET_으로 시작

- 상태: 결정
- 결정: 관리자가 화면에서 바꾸는 시스템 설정은 스크립트 속성에 두고, 이름을 `SYS_SET_<설정>`으로 짓는다. 시트 위치나 Google 로그인 정보처럼 배포할 때 넣는 속성에는 붙이지 않는다.
- 이유: 화면에서 바꾸는 값과 사람이 직접 넣는 값을 이름만 보고 구분하기 위해서.

### 2026-12-24 develop에는 Squash and merge로 합침

- 상태: 결정
- 결정: 작업 브랜치의 PR은 Squash and merge로 합친다. `develop`에는 기능마다 `feat: OO 기능 개발` 커밋 하나와 주요 내용만 남긴다. 방법은 `docs/git-convention.md`에 있다.
- 이유: `develop`에서 어떤 기능이 언제 들어갔는지 쉽게 보고, 기능 단위로 되돌릴 수 있다. 세부 이력은 PR에서 볼 수 있다.
- 대안: Create a merge commit. 이어서 만든 브랜치를 옮기지 않아도 되지만 `develop`에 작업 중 커밋이 모두 남아서 고르지 않았다.

### 2026-12-24 관리자용 화면과 API는 admin에 모음

- 상태: 결정
- 결정: 관리자용 API의 controller, dto, route는 `server/src/api/` 아래 각 폴더의 `admin/`에, 화면은 `client/src/admin/`에 둔다. 주소는 `/admin/`으로 시작하고 관리자만 부를 수 있다. 직원 수동 동기화도 여기에 둔다. 업무 규칙은 다루는 데이터의 도메인(`account`, `sync` 등)에 두고 `domain/admin`은 만들지 않는다.
- 이유: 관리자 기능을 한곳에서 찾고 주소로 한 번에 막을 수 있다. 규칙을 도메인에 두면 자동 동기화처럼 관리자를 거치지 않는 실행에서도 같은 로직을 쓴다.

### 2026-12-24 정제 데이터의 탭·열 이름은 한글, 코드는 영문

- 상태: 결정
- 결정: 탭과 열 이름은 한글로 하고(`직원_계정`, `등록시각`), 코드와 API의 이름은 영문 snake_case로 둔다. 둘의 대응은 mapper의 `<도메인>_COLUMNS`에만 적는다. `sequences`, `keys`는 탭과 열 이름을 영문으로 두고 안에 적는 테이블 이름만 한글로 쓴다. 번호 이름은 `*_num` 대신 `*_id`를 쓴다.
- 이유: 시트는 사람이 직접 보고 고친다(사용자 결정). 코드를 영문으로 두면 시트의 열 이름이 바뀌어도 mapper만 고치면 된다.
- 주의: 한글은 같은 글자도 자모가 나뉘어(NFD) 저장될 수 있어, 헤더를 읽을 때 완성형(NFC)으로 맞춘다.
- 대안: 코드도 한글로 쓰기(변환은 필요 없지만 영문 함수 이름과 섞이고, 열 이름이 바뀌면 여러 곳을 고쳐야 함).

### 2026-12-24 계정이 직원을 가리키고, 외부인도 직원 탭에 등록

- 상태: 결정
- 결정: `직원_계정`이 `직원_id`와 `권한_id`를 가진다. 직원과 계정은 필수 1:1이다(직원을 추가하면 계정도 함께 만든다). 외부인은 `사번`이 빈 `직원` 행으로 등록한다(2026-12-24부터 "임의 사용자"라고 부른다). 계정에는 `상태`(`활성`/`차단`)가 있고 `활성`이 아니면 로그인할 수 없다. server의 `user` 도메인은 `employee`로 바꾼다.
- 이유: 사용자가 정한 테이블 구조. 직원은 RAW와 동기화하고, 로그인과 권한은 계정에서 관리한다.

### 2026-12-23 명세 파일은 작업 순서대로 번호를 붙임

- 상태: 결정
- 결정: 명세 파일 이름은 `<번호 4자리>_<작업>.md`로 하고, 목록은 `docs/specs/README.md`에서 관리한다. 브랜치 이름에는 번호를 넣지 않는다.
- 이유: 사용자 결정. 어떤 순서로 작업했고 지금 상태가 어떤지 한눈에 보기 위해서.

### 2026-12-23 DTO는 controller와 service에 따로 둠

- 상태: 결정
- 결정: controller는 `Request`/`Response`(`api/dto/`), service는 `Command`/`Query`/`Result`(`domain/<도메인>/dto/`)를 쓴다. 엔티티는 service 밖으로 나가지 않고, entity와 repository는 DTO를 모른다. DAO는 따로 두지 않는다.
- 이유: 사용자 결정. 계층마다 무엇을 주고받는지 타입으로 드러내기 위해서. DAO의 역할은 `SheetClient`가 이미 맡고 있다.
- 단점: 엔티티와 필드가 거의 같은 타입이 생겨 열을 추가할 때 고칠 곳이 늘어난다. 빠뜨리면 `test/domain/*/dto/` 테스트가 실패한다.

### 2026-12-23 client 테스트도 Vitest로

- 상태: 결정
- 결정: client에도 server와 같은 버전의 Vitest를 개발용으로 추가한다. 테스트는 `client/test/`에 `src/`와 같은 구조로 둔다. Model, ViewModel, 통신 코드를 대상으로 하고, 화면 렌더링 테스트 도구는 추가하지 않는다.
- 이유: 토큰 자동 갱신처럼 실수하기 쉬운 로직을 반복해서 확인하기 위해서. 사용자가 확인함.

### 2026-12-23 로그인 토큰은 AccessToken과 RefreshToken으로

- 상태: 결정 (세부 사항은 `docs/specs/0002_login.md`)
- 결정: AccessToken은 캐시에 30분, RefreshToken은 정제 스프레드시트의 `sessions` 탭(2026-12-24부터 `로그인_세션`)에 12시간 둔다. 둘 다 임의의 값이고 해시만 저장한다. RefreshToken은 갱신할 때마다 바꾼다. client는 Zustand `persist`로 `sessionStorage`에 보관한다. `sessions` 탭은 소프트 삭제하지 않고 행을 지운다.
- 이유: 사용자 결정. GAS 캐시는 저장 시간을 보장하지 않아 캐시만 쓰면 일찍 로그아웃될 수 있다.
- 대안: 세션 토큰 하나를 Sheets에 보관(더 단순함), AccessToken을 JWT로 하기(로그아웃해도 만료 전까지 유효함).

### 2026-12-23 시트와 잠금 도구는 common/sheet, common/lock에

- 상태: 결정
- 결정: `common/repository/`를 `common/sheet/`(`sheetClient.ts`, `sheetFormat.ts`)와 `common/lock/`(`scriptLock.ts`)으로 나눈다. `DataSheet`는 `SheetClient`, `SpreadsheetDataSheet`는 `GoogleSheetClient`로 바꾼다. GAS API는 repository와 이 두 폴더에서만 쓴다.
- 이유: repository가 아니라 repository와 service가 쓰는 도구인데 이름 때문에 헷갈렸다.
- 대안: `common/gas/`(시트인지 잠금인지 드러나지 않음), `infra/`(`src/` 바로 아래 폴더가 늘고 도메인 repository와 경계가 모호함).

### 2026-12-23 server 폴더를 api와 domain으로 묶음

- 상태: 결정
- 결정: `server/src/` 바로 아래에는 `config`, `api`, `trigger`, `domain`, `common`만 둔다. `route`, `controller`, `filter`, `advice`와 API 타입은 `api/`에, `account`, `user` 같은 도메인은 `domain/`에 둔다. 테스트도 같은 구조로 둔다.
- 이유: 도메인, API 처리, 공용 폴더가 한 줄에 섞여 늘어나 관리하기 어려웠다. `api`와 `trigger`가 `domain`을 부른다는 방향도 폴더로 드러난다.
- 대안: 도메인만 `domain/`으로 묶기(API 처리 폴더가 그대로 남음), controller와 route를 도메인 폴더에 넣기(controller를 도메인 밖에 두기로 한 결정과 다름).

### 2026-12-23 에러 처리는 advice, 접근 설정은 securityConfig

- 상태: 결정
- 결정: 필터와 controller에서 난 에러는 `advice/errorAdvice.ts` 한 곳에서 응답으로 바꾼다. API는 기본적으로 로그인이 필요하고, 로그인 없이 열 API만 `config/securityConfig.ts`에 적는다. `filter/`는 역할별 폴더로 나누고 `filterChain.ts`는 바로 아래에 둔다.
- 이유: Spring의 `@RestControllerAdvice`, `SecurityConfig`와 같은 역할 구분. 목록에 빠뜨리거나 잘못 적어도 API가 열리지 않는다.
- 대안: 에러 필터를 맨 앞에 두기, 라우트를 anonymous와 secure 두 목록으로 나눠 등록하기.

### 2026-12-23 로그인은 OAuth 2.0으로

- 상태: 결정 (세부 사항은 `docs/specs/0002_login.md`)
- 결정: Google OAuth 2.0으로 로그인하고, 등록된 계정만 허용한다. 개발은 개인 Google 계정의 OAuth 클라이언트로 하고 운영 전에 회사 계정의 클라이언트로 바꾼다.
- 이유: 회사 도메인이 아닌 외부인도 로그인할 수 있어야 한다.
- 대안: GAS의 `Session.getActiveUser()`로 메일 확인. 세션을 직접 관리하지 않아 단순하지만, 배포 계정과 도메인이 다른 사람의 메일은 알 수 없어서 고르지 않았다.

### 2026-12-23 동기화 로그는 SyncLogger로

- 상태: 결정 (Sheets 기록은 동기화 명세에서 정한 뒤 구현)
- 결정: 동기화 로그는 `SyncLogger`(`common/syncLogger.ts`)로 남긴다. 레벨은 `DEBUG`, `INFO`, `WARN`, `ERROR` 4개다. 공통 에러 처리는 잡은 에러를 `record`에 넘기고, `SyncError`면 담긴 `sync`, `type`, `key`대로, 그 외 에러는 `ERROR`로 남긴다.
- 이유: 사용자 결정. Log4j처럼 레벨로 구분하고, 정상 진행(`INFO`)과 에러를 같은 형식으로 남기기 위해서.
- 대안: `SyncError`의 `type`에 `INFO` 등을 추가하기(에러가 아닌 것이 에러가 됨), Log4j의 `TRACE`·`FATAL`까지 두기(이 규모에서는 구분해 쓸 일이 거의 없음).

### 2026-12-23 동기화 에러는 SyncError로

- 상태: 결정 (로그 탭의 열과 보관 기간은 동기화 명세에서 정함)
- 결정: 동기화 에러는 `SyncError`(`common/errors.ts`)로 만들고 `sync`(어느 동기화), `type`, `key`(사번 등 행의 키), `message`를 남긴다.
    - `WARN`: 그 행만 건너뛰고 계속한다. 행을 처리하다 `DomainError`가 난 경우.
    - `ERROR`: 동기화를 중단하고 실패로 끝낸다. 탭·헤더 없음 등 그 외 에러.
    - entity와 다른 service는 지금처럼 `DomainError`를 던지고, 동기화 service가 `SyncError`로 바꾼다.
- 이유: 동기화는 결과를 보여줄 화면이 없어, 로그만 보고 어디서 무엇이 잘못됐는지 알 수 있어야 한다.

### 2026-12-23 entity와 mapper도 클래스로

- 상태: 결정
- 결정: entity와 mapper도 클래스로 만든다. entity는 데이터와 규칙을 함께 갖고 메서드로 자기 상태를 바꾼다. mapper는 `toEntity`, `toRecord`를 갖고 컨테이너에 등록해 repository가 주입받는다. 저장하기 전의 번호는 `null`이다.
- 이유: 사용자 결정. 모든 계층의 형태를 맞추는 것이 다루기 편해서.
- 주의: client로 보낼 때는 controller에서 필요한 값만 담은 일반 객체로 바꾼다.
- 대안: entity와 mapper를 데이터 타입과 순수 함수로 두기.

### 2026-12-22 service와 repository는 클래스로

- 상태: 변경됨 (entity와 mapper는 "entity와 mapper도 클래스로"에서 바뀜, 나머지는 유지)
- 결정: 의존성을 받는 service, repository, 시트·잠금 접근은 클래스로 만든다. entity와 mapper는 데이터 타입과 순수 함수로 둔다.
- 이유: 사용자 결정. 보조 함수에 repository를 매번 넘기지 않고 `private` 메서드로 정리하기 위해서. entity는 GAS가 client로 보내는 데이터라 일반 객체로 유지한다.
- 대안: 함수가 객체를 반환하는 방식(`createXxx`).

### 2026-12-22 server 의존성 주입은 Awilix로

- 상태: 결정
- 결정: server에 `awilix`를 도입하고 `src/config/container.ts` 한 곳에서 시트, 잠금, 시계, repository, service를 등록한다. 테스트는 같은 컨테이너에서 시트, 잠금, 시계만 가짜로 바꿔 쓴다.
- 이유: 사용자 결정. 파일마다 흩어져 있던 조립 코드를 한 곳에 모으기 위해서. 데코레이터 없이 클래스를 그대로 등록할 수 있다.
- 주의: Node용인 `awilix` 대신 `awilix/browser`에서 import한다. 의존성 이름을 잘못 적으면 빌드가 아니라 실행할 때 에러가 나므로, `test/config/container.test.ts`에서 등록한 것을 모두 만들어 본다.
- 대안: 직접 조립하는 `container.ts`, `tsyringe`·`InversifyJS`(클래스와 데코레이터 필요).

### 2026-12-22 entity와 service의 규칙 구분

- 상태: 결정
- 결정: 엔티티 하나만 보고 판단할 수 있는 규칙(필수 값, 값 정리, 상태 변경)은 entity에, 다른 행과 비교해야 하는 규칙(고유성)은 service에 둔다. 조회(번호·메일로 찾기, 삭제된 행 제외)는 repository가 맡고, service는 조회 결과로 규칙만 판단한다.
- 이유: entity가 전체 목록을 알 필요가 없게 하고, 규칙을 어디에 둘지 헷갈리지 않게 하기 위해서.

### 2026-12-22 `*_by` 열을 두지 않음

- 상태: 결정
- 결정: 정제 데이터의 공통 열은 `created_at`, `updated_at`, `deleted_at` 3개만 둔다. 누가 바꿨는지(`created_by`, `updated_by`, `deleted_by`)는 기록하지 않는다.
- 이유: 과하고 관리하기 어렵다는 사용자 결정.

### 2026-12-22 server 폴더는 도메인별로 나눔

- 상태: 결정
- 결정:
    - `server/src/` 아래를 도메인(`account`, `user`)으로 나누고, 각 도메인 안에 `entity/`, `repository/`, `service/`를 둔다. `repository/mapper/`는 시트 행과 엔티티 사이의 변환만 맡아 시트 없이 테스트할 수 있게 한다.
    - `controller/`, `trigger/`, `route/`는 도메인 폴더가 아니라 `src/` 바로 아래에 둔다. `controller/`, `trigger/`는 첫 파일이 생길 때 만든다. (위치 변경됨: 2026-12-23 `api/`와 `domain/`으로 묶음)
    - Awilix 컨테이너 같은 설정은 `config/`에 둔다.
    - 폴더 이름은 단수로 쓴다.
    - 여러 도메인이 함께 쓰는 것(시트 접근, 잠금, 날짜, 에러)은 `common/`에 둔다.
    - 공통 열 3개와 이를 다루는 함수(생성·수정·소프트 삭제·복구 기록, 시트 값 변환)는 공통으로 빼지 않고 도메인마다 직접 적는다. 공통 열 규칙을 바꿀 때는 모든 도메인을 함께 고친다.
    - `account_num` 같은 번호는 DB의 auto increment처럼 테이블(repository)이 저장할 때 매긴다. 마지막 번호는 `sequences` 탭에 적어, 행을 직접 지워도 재사용하지 않는다(2026-12-23 추가). entity와 service는 번호를 만들지 않는다. 잠금은 고유성 확인과 저장을 함께 묶어야 하므로 service가 건다.
    - 테스트는 `server/test/`에 같은 구조로 두고, 가짜 시트와 잠금은 `test/support/`에 둔다. service 테스트는 가짜 시트를 쓰는 실제 repository로 한다.
- 이유: 사용자 결정.
- 대안: 계층별 폴더(`services/`, `repositories/`, `entities/`).

### 2026-12-22 server 진입점: API 필터 체인과 trigger 계층

- 상태: 결정 (필터 체인 구현됨)
- 결정:
    - API는 `serverApi → 필터 체인 → route → controller`로 들어온다. 필터는 Spring Security처럼 앞단·뒷단 작업을 할 수 있는 `(request, context, next)` 형태의 동기 함수다.
    - 라우트는 anonymous(인증 없이 허용)와 secure(인증 필요)로 나눈다. 새 API는 기본 secure.
    - 트리거는 controller를 거치지 않고 `main.ts → trigger → service`로 들어온다. trigger 계층이 실행자 기록(`system`), 로그, 에러 처리를 맡는다. (변경됨: 실행자 기록은 없앰)
    - API와 트리거는 같은 service를 쓴다.
- 이유: 인증·로그 같은 공통 처리를 controller마다 반복하지 않고 한 곳에서 관리하기 위해서. 트리거에 가짜 요청이나 HTTP 개념이 섞이지 않게 하기 위해서.
- 대안: 트리거를 가짜 `ApiRequest`로 controller에 보내기, `main.ts`에서 service를 바로 호출하기. 각각 HTTP 개념이 섞이거나 `main.ts`에 트리거 전용 코드가 쌓여서 고르지 않았다.

### 2026-12-22 server 테스트는 Vitest로

- 상태: 결정
- 결정: server에 Vitest를 도입한다. 도메인 규칙과 service는 가짜 repository로, 시트 값 변환은 `SpreadsheetApp`과 분리한 순수 로직으로 테스트한다. `SpreadsheetApp`을 직접 호출하는 부분은 자동 테스트하지 않는다.
- 이유: 핵심인 도메인 규칙을 명령 한 번에 반복해서 확인하기 위해서. Vite를 이미 쓰고 있어 설정이 간단하다.
- 테스트 위치: Spring처럼 `server/test/`에 `server/src/`와 같은 폴더 구조로 둔다. 테스트도 `tsc`로 타입 검사한다.
- 대안: GAS 편집기에서 실행하는 확인용 함수. 실제 환경에서 확인되지만 매번 수동이고 확인용 코드가 남아서 고르지 않았다.

### 2026-12-22 권한 체계는 4단계

- 상태: 결정 (세부 사항은 권한 관련 명세에서 정함)
- 결정: 권한은 4단계다. prototype의 6개 권한을 대체한다.
    - 관리자 (대표 포함): 전체
    - C레벨: 면접관으로 초대받은 후보의 이력서, 연봉이 보임
    - 면접관: 초대받은 후보의 이력서, 연봉이 가려짐
    - 일반: 공고 열람과 공유
- 이유: 담당자 피드백.

### 2026-12-22 모든 계열 법인을 대상으로 함

- 상태: 결정
- 결정: 에이비티아시아뿐 아니라 모든 계열 법인의 직원이 이 프로젝트의 대상이다. 직원이 아니더라도 관리자가 수동으로 접근을 허용한 사람은 접속할 수 있다.
- 이유: 사용자 요구사항.

### 2026-12-22 Sheets를 RAW 데이터와 정제 데이터로 나눠 관리

- 상태: 결정
- 결정:
    - Google 스프레드시트를 DB로 쓰고, 데이터를 RAW 데이터와 정제 데이터로 나눈다.
    - RAW 데이터는 앱이 절대 수정하지 않는다(읽기만).
    - 정제 데이터의 각 탭에 `created_at`, `created_by`, `updated_at`, `updated_by`, `deleted_at`, `deleted_by` 열을 두고, 소프트 삭제는 `deleted_at` 기준으로 한다. 관리자가 데이터를 바꿀 수 있으므로 누가 바꿨는지(`*_by`)도 남긴다. (변경됨: `*_by`는 없앰)
    - `updated_*`는 백엔드에서 값이 실제로 바뀐 경우에만 갱신한다.
    - RAW 데이터가 항상 옳다고 보고, 대량 삭제 방지 장치는 두지 않는다.
    - RAW 값은 탭 이름과 헤더 이름으로 찾는다.
    - 소프트 삭제된 행이 RAW에 다시 나타나면 복구한다.
    - 반영 결과와 반영하지 못한 불완전한 행은 로그로 남긴다.
    - 정제 데이터는 RAW와 다른 스프레드시트에 둔다.
    - 정제 데이터의 탭과 열 이름은 SQL처럼 snake_case로 쓴다. (변경됨: 2026-12-24 한글로 바꿈)
    - 정제 탭과 헤더는 백엔드가 만들지 않고 사람이 직접 만들고 관리한다.
    - RAW 행과 정제 행은 사번으로 연결한다. 겸직 행(`비고=겸직`)은 현재 범위에서 제외한다.
    - `*_by`는 `system`(동기화), `admin`(관리자), `user`(사용자 본인) 중 하나를 기록한다. (변경됨: `*_by`는 없앰)
    - 로그는 행이 너무 많아지지 않도록 일별로 나눠 관리한다.
    - 시간 기반 트리거는 코드로 만들지 않고 환경마다 GAS 편집기에서 직접 등록한다. 등록할 설정(함수, 유형, 간격)은 README에 명시한다. 이유: 설정이 문서에 명시적으로 드러나야 나중에 관리하기 쉽다.
    - 개발 환경(개인 GAS, feature, develop)은 가짜 데이터 시트를 RAW로 쓴다. 운영 환경은 아직 접근할 수 없어 비어 있다.
    - RAW 데이터는 외부 Python 수집 프로그램이 정해진 시간에 Sheets로 올린다. 이 부분은 프로젝트 범위 밖이라 바꿀 수 없고, Sheets와 GAS만으로 해결한다.
    - RAW 데이터 변경은 GAS에서 감지하고, 업로드가 끝난 뒤 지연을 두고 정제 데이터에 추가, 수정, 소프트 삭제로 반영한다.
    - 반영은 시간 기반 트리거(자동)와 수동 실행(관리자가 즉시 실행)으로 한다. 접속 시 확인 방식은 요청이 느려지고 동시 접속 처리가 복잡해서 고르지 않았다.
    - 편집 트리거는 쓰지 않는다. RAW는 API로 올라오므로 편집·변경 트리거가 실행되지 않는다. (처음에는 편집 트리거로 감지하려 했으나 RAW 수집 방식을 확인하고 바꿈)
    - 스프레드시트 위치는 GAS 스크립트 속성에 둔다. 속성 이름은 정제 데이터 `CLEANED_DATA_SHEETS`, RAW 데이터 `RAW_DATA_SHEETS`이고 값은 스프레드시트 ID다. (2026-12-23 결정)
- 이유: 원본(RAW)을 그대로 보존하면서 앱에서는 정리된 데이터를 쓰기 위해서.
- 미정:
    - 트리거 주기, 변경 여부 판단 방법 (파일 수정 시각 확인 등)
    - 수동 실행 위치 (앱의 관리자 기능 등)
    - 바뀐 데이터를 확인·수집하는 방법
    - 업로드 완료 판단 방법, 지연 시간
    - 로그 형식, 일별로 나누는 방법, 보관 기간
    - 탭 이름 규칙

### 2026-12-22 SDD(Spec-Driven Development)로 개발

- 상태: 결정
- 결정: 기능마다 `docs/specs/<번호>_<작업>.md` 명세를 먼저 작성하고 승인받은 뒤 구현한다. 명세 템플릿은 `docs/specs/_template.md`.
- 이유: 구현 전에 요구사항, 도메인 모델, API, 완료 기준을 합의해 두기 위해서.
- 대안: GitHub Spec Kit 같은 SDD 도구. 새 도구 도입 없이 마크다운 템플릿으로 먼저 시작한다.

### 2026-12-22 폴더 구조는 개발하면서 정함

- 상태: 변경됨 (server는 "server 폴더는 도메인별로 나눔"에서 결정, client는 보류)
- 결정: DDD, server의 controller-service-repository, client의 MVVM은 따르되, 구체적인 폴더 구조와 파일 이름 규칙은 아직 정하지 않는다.
- 이유: 실제 기능을 만들어 보면서 맞는 구조를 정하기 위해서.

### 2026-12-22 아키텍처

- 상태: 결정
- 결정: DDD를 따른다. server는 controller-service-repository, client는 MVVM 구조로 설계한다.
- 이유: 도메인 규칙과 GAS API 의존을 분리해 테스트와 변경을 쉽게 하기 위해서.

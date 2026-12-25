# 작업 현황: jmg

`jmg`의 세부 진행 상황을 적는다. 팀 전체가 알아야 하는 것은 [`docs/progress.md`](../progress.md)에도 적는다.

## 지금 하는 작업: 0003 직원 데이터 수동 동기화

브랜치 `feature/jmg/employee-sync`. 단계는 [명세 7장](../specs/0003_employee-sync.md)에 있다.

- [x] 명세 승인, 완료된 명세 0001, 0004, 0005 수정 (2026-12-25)
- [x] 1단계: `직원`의 새 열 5개 (2026-12-25)
- [ ] 2단계: `common/`의 RAW 읽기, 일괄 추가·수정, 잠금 에러
- [ ] 3~9단계
- [ ] **push하기 전에** feature 시트의 `직원` 탭에 열 5개 추가 (`docs/sheet-changes.md`)
- [ ] 퇴사자명부 1행에 `사번` 헤더가 있는지 확인

그다음은 권한 관리 명세.

## 할 일

- [ ] PR 양식(`.github/pull_request_template.md`)을 `main`에도 넣을지 정하기. 양식은 기본 브랜치(`main`)에 있어야 자동으로 나온다. 넣지 않으면 README와 `docs/git-convention.md`의 "자동으로 나오는 양식"을 고친다
- [ ] `kjw`에게 브랜치 제한 확인 부탁하기 (`feature/kjw/...`는 push되고 `feature/pjh/...`는 거부되는지)
- [ ] `pjh`, `yys` 배포 환경 추가 (README의 "내 배포 환경 추가하기")
- [x] `kjw` 배포 환경 추가, 배포와 로그인 확인 (2026-12-24)
- [x] 브랜치 규칙, 팀 작업 규칙, 배포 설정을 `develop`에 합치기 (2026-12-24, `feature-fin/jmg/branch-rule`)
- [ ] develop 웹앱에서 시스템 로그와 시스템 설정 확인
- [ ] 정제 시트의 링크 공개 끄기 (실제 데이터를 넣기 전에)
- [ ] feature 정제 시트 `직원`의 임시 성명을 실제 이름으로 바꾸기
- [ ] 문서를 develop 기준 `docs/` 브랜치에서 작업할지 정하기 (검토 중. 정하기 전까지 지금 규칙을 따른다)

## 시트 구조 변경 (완료, 2026-12-24)

사용자가 정제 데이터의 테이블 구조를 바꿨다. feature 웹앱에 배포했고, 로그인과 차단을 사용자가 확인했다.

- feature 정제 시트에 새 탭 7개를 만들고 기존 계정 1건을 옮긴 뒤, 기존 탭(`accounts`, `users`, `sessions`)과 `sequences`, `keys`의 예전 행을 지움.
- 정한 것: 시트의 탭·열 이름은 한글(NFC), 외부인은 사번이 빈 `직원` 행으로 등록, 계정이 `직원_id`와 `권한_id`를 가짐, 직원과 계정은 필수 1:1, 세션은 `계정_id`를 가리킴, `상태`는 `활성`/`차단`이고 차단이면 로그인 거부, `성명` 필수, `입사일`은 RAW의 `그룹입사일`, `공고_id`는 원본의 공고ID.
- 코드와 API 이름은 영문으로 두고 mapper에서 변환한다.
- 2026-12-24 명세(0001, 0002)와 코드를 새 구조로 바꿈. lint, 빌드, 테스트 통과(server 183개, client 35개).
- 다음은 아래 체크리스트대로 develop에 배포하는 것이다.

## develop 웹앱에 로그인 배포하기 (체크리스트)

feature와 develop은 GAS 프로젝트, 웹앱 주소, 스크립트 속성, 권한 승인이 모두 따로다. feature에서 한 준비를 develop에도 한 번 해야 한다. 자세한 방법은 README의 "정제 데이터 시트 준비", "Google 로그인 준비"에 있다.

이미 된 것 (2026-12-23 확인): GitHub `develop` environment의 secret 3개, `deploy-develop.yml`, `feature/login`과 `develop` 사이에 충돌 없음(`feature/account` 내용도 `feature/login`에 들어 있음).

환경 세팅 (합친 뒤에 하기로 함, 2026-12-24)

- [x] feature 웹앱에서 30분 뒤 로그인 유지 확인 (2026-12-24 사용자 확인)
- [x] develop용 정제 스프레드시트 만들기. feature 시트에서 **파일 > 사본 만들기**를 쓰면 탭, 헤더, 서식이 그대로 온다. `로그인_세션`의 2행부터는 지운다
- [x] 배포 계정이 그 시트의 편집 권한을 갖는지, 링크 공개가 꺼져 있는지 확인
- [x] develop GAS 프로젝트의 **배포 관리**에서 웹앱 주소(`/exec`) 복사
- [x] OAuth 클라이언트의 **승인된 리디렉션 URI**에 그 주소 추가. develop은 새 클라이언트를 따로 만들어 씀. 스크립트 속성의 ID와 보안 비밀번호도 새 클라이언트의 것이어야 한다
- [x] develop GAS 프로젝트에 스크립트 속성 4개 입력: `CLEANED_DATA_SHEETS`(develop 시트 ID), `GOOGLE_REDIRECT_URI`(develop 웹앱 주소), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- [x] `직원`, `직원_계정`에 로그인할 사람이 있는지 확인. 첫 관리자는 `권한_id`가 `1`이어야 관리 화면을 쓸 수 있다

합치기

- [x] `feature/login` push (2026-12-24). 이후 커밋이 더 생기면 다시 push한다
- [x] base를 **`develop`** 으로 PR을 만들고 합친다. 합치는 순간 develop 웹앱에 자동 배포된다
- [x] GitHub Actions의 develop 배포가 성공했는지 확인

환경 세팅 뒤

- [x] 배포 계정으로 develop GAS 편집기를 새로고침하고 `doGet`을 실행해 스프레드시트와 외부 서비스 권한 승인
- [x] develop 웹앱 접속 확인 (2026-12-24)
- [ ] develop 웹앱에서 새로고침, 로그아웃, 미등록 계정, 관리 화면 확인
- [ ] 편집기에서는 시트가 열리는데 웹앱만 권한 에러가 나면 README의 "로그인이 안 될 때"대로 연결을 지우고 다시 승인한 뒤 새 버전으로 배포

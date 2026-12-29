# Git 컨벤션

## 브랜치

### 종류

| 브랜치 | 용도 | push 시 자동 배포 |
|---|---|---|
| `main` | 운영(production) 기준. `develop`에서 검증된 내용만 합친다 | 없음 |
| `develop` | 개발 기준. 작업 브랜치를 PR로 합친다 | `develop` 웹앱 |
| `feature/[이름]/[기능명]` | 기능 개발, 설정 변경 등 개인 작업 | `[이름]`의 GAS 웹앱. 지금은 `jmg`, `kjw`, `pjh`, `yys`가 설정됨 |
| `refact/[이름]/[작업명]` | 동작 변화 없는 코드 구조 개선 | `[이름]`의 GAS 웹앱. 지금은 `jmg`만 설정됨 |
| `feature-fin/[이름]/[기능명]` | `develop`에 합친 작업 브랜치. 세부 이력을 보려고 남겨 두고, 더 작업하지 않는다 | 없음 |
| `prototype` | 화면 프로토타입 | 없음 |

- `main`, `develop`에는 직접 push하지 않는다. `develop`에 반영하려면 반드시 작업 브랜치에서 PR을 만들어 합친다.
- **push하면 바로 배포된다.** `feature/[이름]/**`를 push하면 그 사람의 웹앱이 덮어써진다. 배포 설정이 없는 이름은 배포되지 않는다. 추가하는 방법은 README의 "내 배포 환경 추가하기"에 있다.

### 이름 규칙

- 형식: `feature/[이름]/[기능명]` (예: `feature/jmg/project-list`)
- `[이름]`은 작업하는 사람이다. 아래 중 하나를 쓰고, 팀원이 바뀌면 이 목록과 `CLAUDE.md`를 함께 고친다.
    1. `jmg`
    2. `kjw`
    3. `pjh`
    4. `yys`
- `[기능명]`은 영문 소문자와 `-`만 쓴다.
- 명세가 있는 기능은 명세 파일 이름과 맞춘다. 번호는 뺀다. (예: `docs/specs/0004_project-list.md` → `feature/jmg/project-list`)
- 한 브랜치에서는 한 기능(명세 하나)만 작업한다.

### 작업 흐름

1. 최신 `develop`에서 브랜치를 만든다.

   ```bash
   git switch develop
   git pull
   git switch -c feature/[이름]/[기능명]
   ```

2. 작업하고 커밋한다. push 전에 lint와 빌드를 확인한다(client 먼저).
3. `git push -u origin feature/[이름]/[기능명]`
4. 최신 `develop`을 반영하고 검사를 다시 한 뒤, GitHub에서 PR을 만든다. base는 `develop`이고, 자동으로 나오는 양식을 채운다. 작성자가 아닌 사람이 확인하고 합친다.
5. **Squash and merge**로 합친다. `develop`에는 기능 하나가 커밋 하나로 남고, 세부 이력은 PR에 남는다.
6. 합쳐진 브랜치는 지우지 않고 `feature-fin/[이름]/[기능명]`으로 이름을 바꿔 남긴다(예: `feature/jmg/project-list` → `feature-fin/jmg/project-list`). GitHub에서 이름을 바꾸고, 로컬은 `git branch -m`으로 바꾼다. 고칠 것이 생기면 `develop`에서 새 브랜치를 만든다.

#### develop에 남기는 커밋

- 제목은 `feat: 로그인 기능 개발`처럼 기능 단위로 쓴다.
- 본문에는 주요 내용만 짧게 쓴다. 파일 목록은 적지 않는다.

#### 합치기 전 브랜치에서 이어서 작업한 경우

Squash로 합치면 `develop`의 커밋이 원래 브랜치의 커밋과 달라진다. 이어서 만든 브랜치는 앞 브랜치가 합쳐진 뒤 새 `develop` 위로 옮긴다.

```bash
git fetch
git rebase --onto origin/develop <앞 브랜치> <이어서 만든 브랜치>
```

## 커밋

### 형식

```
<type>: <요약>

- <작업한 것>
    - <파일>
    - <파일>
- <작업한 것>
    - <파일>
```

- **요약**: 한국어로, 무엇을 했는지 한 줄로 쓴다. 끝에 마침표를 찍지 않는다.
- **본문**: 빈 줄 다음에 작업한 것을 `-` 목록으로 쓰고, 그 아래에 해당 파일을 들여쓴 `-` 목록으로 쓴다.
    - 작업한 것은 한 줄에 하나만 짧게 쓴다. 파일 경로와 설명을 한 줄에 섞지 않는다.
    - 파일은 저장소 루트 기준 경로로 쓴다. 같은 폴더의 파일이 많으면 폴더로 묶어도 된다(예: `.claude/agents/`).
    - 파일 하나만 바꾼 작은 커밋은 본문을 생략할 수 있다.
- AI가 작성한 커밋은 마지막에 `Co-Authored-By:` 줄을 남긴다.

예시:

```
feat: 프로젝트 목록 조회 API 추가

- 프로젝트 엔티티 추가
    - server/src/domain/project/entity/project.ts
- 시트에서 프로젝트 목록 읽기
    - server/src/domain/project/repository/projectRepository.ts
- GET /projects 라우트 등록
    - server/src/api/route/projectRoute.ts
    - server/src/api/route/index.ts
```

> 폴더 구조는 `docs/decisions.md`에서 정한 것을 따른다.

### type

| type | 용도 | 예시 |
|---|---|---|
| `feat` | 기능 추가, 기능 동작 변경 | `feat: 프로젝트 목록 조회 API 추가` |
| `fix` | 버그 수정 | `fix: 종료일 비교 시 시간대 오류 수정` |
| `refactor` | 동작 변화 없는 코드 구조 개선 | `refactor: 시트 헤더 처리를 공통 함수로 분리` |
| `test` | 테스트 추가, 수정 | `test: project service 테스트 추가` |
| `docs` | 문서 (`README.md`, `docs/`의 명세·결정 기록) | `docs: 프로젝트 목록 명세 작성` |
| `chore` | 빌드, 배포, 패키지, 설정, AI 지침(`CLAUDE.md`, `.claude/`) | `chore: feature/** 브랜치 배포 구성` |
| `proto` | 프로토타입 작업 (`prototype` 브랜치) | `proto: 관리 메뉴 추가` |
| `init` | 저장소, 프로젝트 최초 생성 | `init: 프로젝트 생성` |

### 커밋 단위

- 한 커밋에는 한 가지 목적만 담는다. 기능 추가와 관계없는 리팩터링은 나눠서 커밋한다.
- 명세가 있는 기능은 명세의 **작업 단계 하나**를 한 커밋의 기준으로 삼는다.
- 명세 작성·수정(`docs`)과 구현(`feat`)은 따로 커밋한다.
- 커밋마다 빌드가 성공하는 상태를 유지한다.

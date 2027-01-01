# 이력서를 읽는 AI 고르기

| 항목 | 내용 |
|---|---|
| 상태 | 승인 |
| 작성일 | 2027-01-01 |
| 승인일 | 2027-01-01 |
| 작업자 | `jmg` |
| 브랜치 | `feature/jmg/resume-autofill` ([0012](0012_resume-autofill.md)와 같은 브랜치. `develop`에 함께 합친다) |

> 상태가 **승인**이 된 뒤에 구현을 시작한다. 구현 중 명세와 다르게 해야 하면 이 문서를 먼저 고치고 다시 승인받는다.

이력서를 읽는 규칙(네 값, 20MB, 값 확인, 칸 채우기, 로그에 남기지 않는 것)은 0012를 따르고, 여기에는 달라지는 것만 적는다. `(제안)`은 작성자가 정한 것, `(미확인)`은 확인하지 못한 것이다.

## 1. 배경

- 지금은 이력서를 Gemini로만 읽는다.
- 관리자가 **시스템 설정**에서 Gemini와 Claude 중 하나를 고르고, 고른 회사의 API로 이력서를 읽게 한다.

## 2. 요구사항

### 해야 하는 것

- [ ] 관리자가 시스템 설정에서 이력서를 읽을 AI를 Gemini와 Claude 중에서 고른다.
- [ ] 이력서 PDF는 고른 AI로만 보낸다. 화면에 보인 AI와 다른 AI로는 보내지 않는다.
- [ ] 등록·수정 창은 파일을 고르기 전, 읽는 동안, 읽은 결과, 실패했을 때 모두 지금 쓰는 AI의 이름을 보여준다.
- [ ] 어느 AI로 읽어도 네 값, 값을 확인하는 규칙, 응답의 모양이 같다.
- [ ] API 키가 없는 AI는 고를 수 없고, 화면에 키가 없다고 알린다. 키 값은 client로 보내지 않는다.
- [ ] 관리자가 시스템 설정의 스위치로 AI 기능을 켜고 끈다 (사용자, 2027-01-01).
- [ ] 스위치가 꺼져 있거나, 고른 AI가 없거나, 고른 AI의 키가 GAS에 없으면 AI 기능을 끈다. 시스템 설정과 등록·수정 창에 비활성화 문구를 보여주고 파일을 고를 수 없게 한다 (사용자, 2027-01-01).

### 하지 않는 것

- 실패했을 때 다른 AI로 자동으로 바꾸거나 다시 보내기. 고르지 않은 회사로 이력서가 나가지 않게 하기 위해서다
- 등록·수정 창에서 AI 고르기, 사람이나 공고마다 다른 AI 쓰기
- 화면에서 키, 모델, 지시문 바꾸기
- 두 AI의 결과 비교, 사용량과 요금 보여주기
- Gemini와 Claude 말고 다른 AI, 이력서 읽기 말고 다른 기능에 쓰기 위한 일반화
- 로그 스위치의 저장 방식 바꾸기

## 3. 도메인 모델

### 설정과 저장소

새 탭, 열, 라이브러리는 없다. 스크립트 속성에 둔다.

| 스크립트 속성 (제안) | 값 | 넣는 사람 |
|---|---|---|
| `SYS_SET_AI_ENABLED` | `on` / `off` | 앱. 스위치를 누르면 저장 |
| `SYS_SET_AI_PROVIDER` | `gemini` / `claude` | 앱. 화면에서 바꾸면 저장 |
| `ANTHROPIC_API_KEY` | Claude API 키 | 사용자가 GAS마다 직접 |
| `GEMINI_API_KEY` | Gemini API 키 | 지금과 같음 |

- `SYS_SET_AI_PROVIDER`가 `claude`면 Claude, `gemini`면 Gemini를 쓴다. 다른 값이면 고른 AI가 없는 것이고 AI 기능이 꺼진다 (사용자). 저장한 적이 없을 때도 같다. 대소문자와 공백까지 정확히 같아야 한다.
  - 그래서 0012만 쓰던 GAS도 AI를 고르기 전까지는 꺼져 있다.
- `SYS_SET_AI_ENABLED`는 저장한 적이 없으면 `on`, `on`이 아닌 다른 값이면 꺼짐으로 본다 (제안). 처음에는 AI를 고르기만 하면 켜진다.
- 두 값을 따로 둔다 (제안). 스위치를 껐다 켜도 골라 둔 AI가 남는다.
- feature와 develop의 설정은 따로다. 바꾸면 다음 요청부터 적용된다.
- 모델은 코드에 상수로 둔다. Gemini `gemini-3.5-flash-lite`, Claude `claude-haiku-5-5`(사용자, 2027-01-01).

### 도메인 규칙

- **키가 없는 AI로는 바꿀 수 없다** (제안). 키가 있는지만 보고, 키가 맞는지는 확인하지 않는다. 지금 값과 같은 것을 고르면 아무것도 하지 않는다.
- **AI 기능은 스위치가 켜져 있고, 고른 AI가 있고, 그 AI의 키가 있을 때만 켜진다** (사용자). 하나라도 아니면 꺼진 상태이고 server도 이력서를 어디에도 보내지 않는다. 키를 넣으면 창이나 화면을 다시 열 때 켜진다. 키가 공백뿐이어도 없는 것으로 본다.
  - 다른 AI의 키가 있어도 자동으로 바꾸지 않는다 (제안). 관리자가 시스템 설정에서 키가 있는 AI를 고르면 켜진다.
  - 지원자를 직접 적어 등록하고 고치는 것은 그대로 쓸 수 있다.
  - 창을 연 뒤에 키를 지웠으면 server가 막고 "이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요"라고 안내한다. 창은 지금 설정을 다시 불러와 비활성화 문구로 바뀐다. 스위치를 껐을 때도 같고, 안내는 "AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요"다.
  - 스위치가 꺼져 있어도 AI를 미리 고를 수 있고, AI를 고르지 않았거나 키가 없어도 스위치를 켤 수 있다 (제안). 무엇이 모자라는지는 화면에 보여준다.
  - 키가 있지만 틀린 경우는 읽어 보기 전에는 알 수 없으므로 끄지 않는다. 읽을 때 안내한다.
- **화면에 보인 AI와 지금 설정이 같을 때만 보낸다** (제안). client가 화면에 보인 AI를 파일과 함께 보내고, server가 지금 설정과 비교한다. 다르면 어느 AI에도 보내지 않고 400을 반환한다.
- AI 선택은 로그 스위치와 **따로 저장한다** (제안). 지금 `PUT /admin/settings`는 모든 값을 한꺼번에 보내므로, 여기에 더하면 오래 열어 둔 화면에서 로그 스위치를 누를 때 AI가 예전 값으로 돌아갈 수 있다. 두 관리자가 AI를 동시에 바꾸면 나중 값이 남고, 잠금은 걸지 않는다.
- 로그 스위치 두 개가 서로 덮어쓸 수 있는 것은 그대로 둔다 (제안). 다시 누르면 되는 값이라 이번에 바꾸지 않는다.

### Claude 호출

공식 문서에서 확인한 내용이다(2027-01-01). 실제로 되는지는 1단계에서 확인한다.

| 항목 | 내용 |
|---|---|
| 주소 | `POST https://api.anthropic.com/v1/messages`. `UrlFetchApp`으로 부른다 |
| 헤더 | `x-api-key`(키), `anthropic-version: 2026-10-21`. 키를 URL과 본문에 넣지 않는다 |
| 파일과 지시문 | `messages[0].content`에 `{ "type": "document", "source": { "type": "base64", "media_type": "application/pdf", "data": "<base64>" } }`, 그다음 `{ "type": "text", "text": "<지시문>" }` |
| 결과 형식 | `output_config.format`에 `{ "type": "json_schema", "schema": {...} }`. 스키마에 `required`와 `additionalProperties: false`가 꼭 있어야 하고, 없을 수 있는 값은 `["string", "null"]`로 적는다 |
| `max_tokens` | 8192 (제안). 생각하는 데 쓴 양도 들어가므로 넉넉히 둔다 |
| `output_config.effort` | 보내지 않는다(기본 `medium`) (제안). 1단계에서 느리거나 결과가 잘리면 `low`로 낮춘다 |
| 보내지 않는 것 | `temperature`, `top_p`, `top_k`(400이 난다), 검색이나 실행 같은 도구 |

- 지시문은 Gemini와 같은 것을 쓴다. 스키마도 함께 쓰고, `additionalProperties: false`는 Claude에만 더한다. 이미 확인한 Gemini 요청을 바꾸지 않기 위해서다.
- **결과 읽기**: `stop_reason`을 먼저 본다. `end_turn`이면 `content`에서 `type`이 `text`인 블록의 JSON을 읽는다. 앞에 `thinking` 블록이 올 수 있으므로 첫 블록으로 읽지 않는다.
- `refusal`(거절)과 `max_tokens`(잘림)는 HTTP 200이어도 결과를 받지 못한 것이므로 실패다 (제안). 그 밖의 값이거나 JSON을 읽을 수 없으면 0012처럼 형식이 다른 것으로 보고 네 값을 `null`로 보낸다.
- PDF 한도는 요청 전체 128MB, 600쪽이고 암호 걸린 PDF는 읽지 못한다. 20MB 제한은 그대로 둔다. 20MB PDF를 `UrlFetchApp`으로 보낼 수 있는지와 걸리는 시간은 (미확인).

### 개인정보와 비용

| | Gemini | Claude |
|---|---|---|
| 학습, 제품 개선 | 무료 키는 쓴다. 유료 키는 쓰지 않는다 | 기본으로 쓰지 않는다 |
| 보관 | `store: false`로 끈다. 위반 탐지용 기록은 남을 수 있다 | 기본 30일 뒤 삭제, 정책 위반으로 표시되면 최대 2년. 요청에서 끄는 값은 없다 |
| 비용 | 지금은 무료 키 | 무료 등급이 없어 결제(크레딧)가 필요하다. 100만 토큰당 입력 $0.10, 출력 $0.50(입력 10만 토큰까지). 3쪽 이력서 한 건에 약 $0.0015(어림값) |

- **Claude를 골라도 당분간 지어낸 이력서만 쓴다** (사용자). 실제 이력서는 지원자 동의나 처리 위탁 고지가 필요한지 인사팀이나 법무에 확인한 뒤에 쓴다.
- 실제 이력서를 쓰기 시작할 때 Gemini 키가 아직 무료면 유료로 바꾸거나 지운다 (제안). 무료 키가 남아 있으면 관리자가 Gemini로 바꿨을 때 실제 이력서가 무료 등급으로 나간다.
- 로그, `console`, 에러 메시지에 파일, 파일 이름, 읽은 값, 키, 응답 원문을 남기지 않는 것은 두 AI가 같다.

### 로그

| 경우 | 레벨 | 예 |
|---|---|---|
| AI를 바꿈 | `WARN` | `시스템 설정 변경: 이력서를 읽는 AI Gemini → Claude` (고른 AI가 없었으면 `없음 → Claude`) |
| 스위치를 바꿈 | `WARN` | `시스템 설정 변경: AI 기능 끔` |
| 읽기 실패 | `WARN` | `이력서 읽기 실패: Claude, 한도 초과 (429)` |
| 키 없음 | `WARN` (`warnOnce`) | `이력서 읽기 실패: Claude, 키 없음` |
| 형식이 다름 | `WARN` | `이력서 읽기: Claude, 결과의 형식이 다름 (200)` |

같은 값을 다시 저장했거나, 화면과 설정이 달라 보내지 않았거나, 스위치가 꺼졌거나 고른 AI가 없어서 보내지 않은 경우는 남기지 않는다.

### 코드 구조 (제안)

```
server/src/
  domain/setting/
    entity/aiProvider.ts                        AI 목록, 이름, 키 속성 이름, AiSetting(스위치와 고른 AI)
    service/aiProviderService.ts                find, update
    repository/settingRepository.ts             AI 선택 읽기·저장, 키가 있는지 확인
    dto/settingDto.ts                           AiProviderResult 등 추가
  domain/applicant/
    service/resumeExtractService.ts             aiProviderService로 지금 AI를 알아내 repository를 고른다
    repository/resumeExtractRepository.ts       인터페이스, 에러, 지시문, 스키마, 두 구현의 공통 부분
    repository/geminiResumeExtractRepository.ts Gemini의 요청 모양과 결과 읽기
    repository/claudeResumeExtractRepository.ts Claude의 요청 모양과 결과 읽기
  api/controller/admin/aiProviderController.ts  dto도 새 파일. route는 settingRoute.ts에 추가
  config/container.ts                           aiProviderService, geminiResumeExtractRepository, claudeResumeExtractRepository 등록

client/src/
  model/aiProvider.ts                           타입, 이름, API. 설정과 채용이 함께 쓴다
  store/admin/aiProviderStore.ts                설정 화면의 AI 선택
  pages/admin/setting/                          AI 고르기 영역과 훅 추가
  store/recruit/applicantFormStore.ts           창이 쓰는 AI 불러오기
  pages/recruit/applicant/                      "Gemini" 글자를 지금 AI의 이름으로 바꿈
```

- 키 읽기, `UrlFetchApp` 호출, 에러 메시지 버리기, 상태를 실패 종류로 바꾸기, 네 값 고르기는 공통 부모 클래스에 한 번만 둔다. 두 구현은 요청을 만드는 것과 응답에서 결과 글을 꺼내는 것만 다르다.
- `resumeExtractRepository` 등록은 없애고 두 구현을 각각 등록한다. 고르는 일은 service가 한다.
- `settingService`, `SystemSetting`, `common/`, 필터, 로그인, 권한 코드는 바꾸지 않는다.

## 4. API

| Method | URL | 요청 `data` | 응답 `data` | 에러 |
|---|---|---|---|---|
| GET | `/admin/settings/ai` | | `{ enabled, provider, available }` | |
| PUT | `/admin/settings/ai` | `{ enabled }` 또는 `{ provider }` | 바뀐 뒤의 `{ enabled, provider, available }` | 400 |
| POST | `/admin/applicants/extract` | `{ file, provider }` | 지금의 값 + `provider` | 400 |

- `enabled`는 스위치의 값이다. AI 기능이 켜졌는지는 `enabled`이고 `provider`가 `available`에 있는지로 정한다.
- PUT은 바꾸는 값 하나만 보낸다. 두 관리자가 스위치와 AI를 따로 바꿔도 덮어쓰지 않는다. 둘 다 있거나 둘 다 없으면 400이다.
- `provider`는 `"gemini"` / `"claude"`이고, GET과 PUT의 응답에서는 고른 AI가 없으면 `null`이다. `available`은 키가 있는 AI의 배열이다(예: `["gemini"]`).
- 모두 관리자만 부른다(로그인하지 않으면 401, 관리자가 아니면 403).
- `extract` 요청의 `provider`는 화면에 보인 AI, 응답의 `provider`는 실제로 읽은 AI다.
- `/admin/settings`는 그대로다.

**새 API를 두는 이유 (제안).** 등록·수정 창과 설정 화면이 같은 GET을 쓴다. 창을 열 때마다 한 번 더 부르지만 직접 적는 것은 기다리지 않는다. `GET /me`나 보드 응답에 더하면 관리자가 아닌 사람의 응답까지 바뀌고, 미리 받아 둔 값이 오래될 수 있다.

| 경우 | status | 안내 | 시스템 로그 |
|---|---|---|---|
| `provider`가 없거나 두 값이 아님 (PUT, POST) | 400 | provider이(가) 올바르지 않습니다 | 없음 |
| PUT: `enabled`가 참·거짓이 아님 | 400 | enabled이(가) 올바르지 않습니다 | 없음 |
| PUT: `enabled`와 `provider`를 함께 보냄 | 400 | enabled와 provider 중 하나만 보내 주세요 | 없음 |
| PUT: 고른 AI의 키가 없음 | 400 | Claude API 키가 없습니다. 스크립트 속성에 키를 먼저 넣어 주세요 | 없음 |
| POST: 스위치가 꺼졌거나 고른 AI가 없음 | 400 | AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요 | 없음 |
| POST: 화면에 보인 AI와 지금 설정이 다름 | 400 | 사용하는 AI가 바뀌었습니다. AI 이름을 확인하고 파일을 다시 골라 주세요 | 없음 |
| POST: 키 없음, 인증 실패(401, 403), 결제 문제(402) | 400 | 이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요 | `WARN` |
| POST: 그 밖의 실패(한도 429, 크기 413, 과부하 529, 거절, 잘림, 연결 실패 등) | 400 | Claude에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요 | `WARN` |

- 안내의 AI 이름은 그때 쓴 AI로 바뀐다. 나머지 에러는 0012와 같다.
- 실패 종류에 `결제 필요`(402), `응답 거절`, `응답 잘림`을 더한다. `결제 필요`는 Gemini에도 똑같이 쓴다. 거절과 잘림의 로그에는 상태 200을 붙인다.

## 5. 화면

### 시스템 설정

로그 스위치 아래에 따로 둔다.

```
[켜짐] AI 기능 사용   지원자 등록·수정 창에서 이력서를 AI로 읽습니다. 끄면 직접 적어야 합니다

이력서를 읽는 AI
지원자 등록·수정 창에서 고른 이력서 PDF를 이 AI로 보냅니다.

  (●) Gemini   Google
  ( ) Claude   Anthropic · API 키가 없어 고를 수 없습니다
```

- 스위치는 로그 설정과 같은 모양(`SettingSwitch`)이다.
- AI는 라디오 버튼 두 개다 (제안). 고른 AI가 없으면 둘 다 비어 있다. 누르면 스위치처럼 바로 저장하고, 저장하는 동안 막는다. 실패하면 원래 값으로 되돌리고 이유를 보여준다.
- 키가 없는 AI는 막는다.
- **AI 기능이 꺼져 있으면** 아래 문구 중 먼저 해당하는 하나를 보여준다 (문구는 제안). 고른 표시는 그대로 둔다.
  - 스위치가 꺼짐: "AI 기능이 비활성화되어 있습니다"
  - 두 키가 모두 없음: "AI 기능이 비활성화되어 있습니다. GAS 스크립트 속성에 API 키를 넣어 주세요"
  - 고른 AI가 없음: "AI 기능이 비활성화되어 있습니다. 사용할 AI를 골라 주세요"
  - 고른 AI의 키만 없음: "AI 기능이 비활성화되어 있습니다. Gemini API 키가 없습니다. 키를 넣거나 다른 AI를 골라 주세요"
- 불러오는 중, 실패와 **다시 시도**는 로그 스위치와 따로 보여준다. 한쪽이 실패해도 다른 쪽은 쓸 수 있다.

### 지원자 등록·수정 창

`[AI]` 자리에 `Gemini`나 `Claude`가 들어간다. 나머지 문구와 동작은 0012와 같다.

| 때 | 보이는 글자 |
|---|---|
| 파일을 고르기 전 | 제목 "[AI]로 지원자 정보 입력". 안내 두 줄은 그대로 |
| 읽는 동안, 읽은 뒤 | "[AI]가 읽는 중...", "[AI]가 읽음" |
| 읽은 결과 | 칸마다 "[AI]가 이력서에서 읽음", 완료 안내 "[AI]가 읽은 값이라 틀릴 수 있으니 PDF와 비교한 뒤 저장해 주세요" |

- 창을 열면 지금 AI를 불러온다. 오기 전에는 제목을 "AI로 지원자 정보 입력"으로 두고 "사용하는 AI를 확인하는 중..."을 보여주며, 파일 고르기만 막는다 (제안). 직접 적어 저장하는 것은 막지 않는다.
- **AI 기능이 꺼져 있으면** 이유와 상관없이 제목 "AI로 지원자 정보 입력" 아래에 "AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요"만 보여준다. 안내 두 줄과 파일 선택 버튼은 없다 (문구와 모양은 제안).

```
AI로 지원자 정보 입력
  AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요
```

- 불러오지 못하면 "사용하는 AI를 확인하지 못했습니다"와 **다시 시도**를 보여주고, 파일 고르기를 계속 막는다.
- 읽기가 400으로 실패하면 안내는 그대로 두고 지금 AI를 다시 불러온다 (제안). 창을 연 뒤 설정이 바뀌었으면 제목이 새 이름으로 바뀌고, 입력한 내용을 잃지 않고 파일을 다시 고를 수 있다.
- 읽은 결과의 표시는 응답의 `provider`로 정한다.

## 6. 완료 기준

자동 테스트: server (외부 API는 가짜)

- [ ] `SYS_SET_AI_PROVIDER`가 없거나 `gemini`, `claude`가 아니거나 `SYS_SET_AI_ENABLED`가 꺼짐이면, 읽기를 요청해도 400이고 어느 주소도 부르지 않는다. `SYS_SET_AI_ENABLED`가 없으면 켜짐이다.
- [ ] AI나 스위치를 바꾸면 그 속성만 저장되고 나머지 설정은 그대로다. 스위치를 껐다 켜도 골라 둔 AI가 남는다. 로그 설정을 바꿔도 두 값은 그대로다.
- [ ] 키가 없거나 공백뿐인 AI는 `available`에 없고, 읽기를 요청하면 400이고 어느 주소도 부르지 않는다.
- [ ] 키가 없는 AI로 바꾸면 400이고 설정이 그대로다. 바꾸면 3장의 `WARN` 로그가 남고, 같은 값이면 저장과 로그가 없다.
- [ ] 새 API 두 개는 로그인하지 않으면 401, 관리자가 아니면 403이다. 응답에 키 값이 없다.
- [ ] 설정이 `gemini`면 Gemini 주소만, `claude`면 Claude 주소만 부른다. 실패해도 다른 주소를 부르지 않는다.
- [ ] 요청의 `provider`가 지금 설정과 다르면 400이고 어느 주소도 부르지 않는다. 없거나 잘못된 값도 같다.
- [ ] Claude 요청이 3장의 표와 같다. 키는 헤더에만 있고 `temperature`, `top_p`, `top_k`, 도구가 없다. Gemini 요청은 지금과 같다.
- [ ] `thinking` 블록이 앞에 있어도 네 값을 읽는다. `refusal`과 `max_tokens`는 결과 글이 있어도 실패다.
- [ ] 같은 네 값을 돌려주면 두 AI의 응답이 `provider` 말고는 같다.
- [ ] Claude가 401, 402, 403, 413, 429, 500, 529이거나 연결에 실패하면 4장의 안내와 400을 반환하고, 로그에 AI 이름, 종류, 상태만 남는다.
- [ ] 두 AI 모두 성공과 실패에서 로그, `console`, 에러 응답에 파일, 읽은 값, 키, 응답 원문이 없다.

자동 테스트: client (서버 호출은 가짜)

- [ ] 설정 화면에서 AI를 고르면 바로 저장하고, 실패하면 원래 값으로 돌아가며 이유가 보인다. 키가 없는 AI는 고를 수 없고 이유가 보인다.
- [ ] 로그 설정과 AI 선택 중 하나를 불러오지 못해도 다른 하나는 쓸 수 있다.
- [ ] 5장 표의 글자에 지금 AI의 이름이 나온다. Claude일 때 등록·수정 창에 "Gemini"가 없고, 반대도 같다.
- [ ] AI를 확인하기 전이나 확인하지 못했을 때는 파일을 고를 수 없고, 직접 적어 저장할 수 있다.
- [ ] 스위치가 꺼졌거나, 고른 AI가 없거나, 키가 없으면 등록 창과 수정 창에 비활성화 문구가 보이고 파일 선택이 없다. 직접 적어 저장할 수 있다. 다른 AI의 키가 있어도 같다.
- [ ] 시스템 설정에 비활성화 문구가 보인다. 네 가지 이유마다 문구가 다르다. 스위치는 누르면 바로 저장하고 실패하면 되돌린다.
- [ ] 파일과 함께 화면에 보인 AI를 보낸다. 400이면 AI를 다시 불러와 제목이 바뀌고, 입력한 값은 그대로다.

feature 웹앱에서 직접 확인 (사용자, 지어낸 PDF). 0012의 6장도 이때 함께 확인한다.

- [ ] Claude로 바꾸고 이력서를 고르면 등록 창과 수정 창의 네 칸이 PDF와 맞게 채워지고, 모든 표시가 Claude로 나온다. Gemini로 되돌려도 같다.
- [ ] 현재 연봉과 희망 연봉이 함께 적힌 PDF에서 Claude도 희망 연봉만 가져온다. 지시를 넣은 PDF에서도 지원자의 이름이 나온다.
- [ ] 20MB에 가까운 PDF를 Claude로 읽은 결과와 걸린 시간을 적는다. 암호 걸린 PDF와 깨진 PDF에는 안내가 나온다.
- [ ] 창을 연 채로 다른 탭에서 AI를 바꾼 뒤 파일을 고르면 안내가 나오고 제목이 바뀐다. 다시 고르면 읽힌다.
- [ ] 스위치를 끄면 등록·수정 창에 비활성화 문구가 나오고, 켜면 전에 고른 AI로 다시 읽힌다.
- [ ] Claude를 고른 채 키를 지우고 다시 열면 시스템 설정과 등록·수정 창에 비활성화 문구가 나온다. 키를 다시 넣으면 켜진다.

## 7. 작업 단계

한 단계씩 진행하고, 끝날 때마다 결과를 공유한다. push는 사용자가 요청할 때만 한다.

1. **server: Claude로 읽기.** 설정에 따라 두 AI 중 하나를 부른다. 설정 API와 화면은 아직 없다. 빌드, 테스트
   - 사용자: Anthropic API 키를 만들고 크레딧을 넣는다. `jmg`의 GAS 스크립트 속성에 `ANTHROPIC_API_KEY`를 넣고 `SYS_SET_AI_PROVIDER`를 `claude`로 직접 넣는다. push를 요청하고, 지어낸 PDF로 값이 나오는지와 걸린 시간을 본다. **이때 화면의 글자는 아직 "Gemini"다**
   - 결과와 `effort`, `max_tokens`를 이 명세에 적는다. 안 되면 멈추고 다시 정한다
2. server: 설정 API, `extract`의 `provider` 확인, 로그. 빌드, 테스트. 3단계와 4단계까지 마친 뒤에 push한다(지금 client는 `provider`를 보내지 않는다)
3. client: 시스템 설정의 AI 고르기. lint, 빌드, 테스트
4. client: 등록·수정 창의 AI 이름과 `provider` 보내기. lint, 빌드, 테스트
5. 전체 검사, `reviewer` 검토, 화면 캡처 확인. push한 뒤 웹앱에서 6장과 0012의 6장을 확인(사용자)
6. 문서: 아래 "승인한 뒤 고칠 문서" 중 README, 결정 기록, 작업 현황

**고칠 기존 테스트**

| 파일 | 바뀌는 것 |
|---|---|
| `server/test/api/controller/admin/resumeExtract.test.ts` | 요청과 응답의 `provider`, 로그의 AI 이름 |
| `server/test/support/fakes.ts` | 가짜 설정 저장소에 AI 선택과 키 여부 추가 |
| `client/test/model/recruit/applicantApi.test.ts`, `resumeAutofill.test.ts` | 요청과 응답의 `provider` |
| `client/test/store/recruit/applicantFormStore.test.ts` | 파일을 고르기 전에 AI를 불러옴 |
| `client/test/pages/recruit/applicant/components/ApplicantFormFrame/ApplicantFormFrame.test.tsx` | "Gemini" 글자를 두 AI로 확인 |

### 승인한 뒤 고칠 문서

0012는 승인하면서 고쳤다(2027-01-01). 나머지는 6단계에서 고친다.

| 문서 | 고칠 것 | 확인 |
|---|---|---|
| [0012](0012_resume-autofill.md) (`승인`) | 2장의 "다른 AI로 바꿔 쓰는 구조"를 하지 않는 것에서 뺌. Gemini로 고정한 문구, API, 로그, 코드 구조를 이 명세로 연결 | 이 명세와 함께 승인 |
| [0007](0007_applicant-manage.md) (`승인`) | 5장의 "Gemini가 읽은"을 "설정에서 고른 AI가 읽은"으로 | `kjw` 확인 |
| `docs/decisions.md` | AI를 골라 쓰는 결정, 자동 전환 없음, 실제 이력서를 쓰는 조건을 새 항목으로 추가. 2027-01-01 Gemini 항목은 `변경됨` | |
| `README.md` | "이력서 읽기 준비"에 Claude 키 준비, AI 고르는 방법, 안내 문구의 AI 이름 | |
| `docs/specs/README.md`, `docs/progress.md`, `docs/progress/jmg.md` | 상태와 진행 상황 | |

[0005](0005_system-log.md)(`구현 완료`)는 고치지 않는다(사용자, 2027-01-01). 0005의 2장은 "로그 말고 다른 시스템 설정"을 하지 않는 것으로 적었지만, AI 선택은 이 명세를 따른다. 로그 설정의 동작과 API는 그대로다.

`CLAUDE.md`는 고칠 것이 없다(`ResumeExtractRepository`가 이미 있고 규칙이 바뀌지 않는다). 탭과 열이 그대로라 `docs/sheet-changes.md`도 고치지 않는다.

## 8. 변경 이력

승인 후 바뀐 내용과 이유.

| 날짜 | 변경 내용 | 이유 |
|---|---|---|
| 2027-01-01 | `SYS_SET_AI_PROVIDER`가 `claude`나 `gemini`가 아니면 Gemini로 보는 대신 AI 기능을 끔. AI 기능을 켜고 끄는 스위치(`SYS_SET_AI_ENABLED`)를 더함. 설정 API를 `/admin/settings/ai`로 바꾸고 `enabled`를 더함 | 사용자 결정 |

## 9. 확인 필요

### 정한 것 (사용자, 2027-01-01)

| 내용 | 답 |
|---|---|
| AI를 고르는 곳 | 시스템 설정. 관리자가 Gemini와 Claude 중에서 고른다 |
| Claude 모델 | `claude-haiku-5-5` |
| 브랜치 | 0012와 같은 브랜치에서 이어서 한다 |
| `SYS_SET_AI_PROVIDER`의 값 | `claude`면 Claude, `gemini`면 Gemini, 다른 값이면 AI 기능을 끈다 |
| AI 기능 스위치 | 시스템 설정에 둔다 |
| GAS에 키가 없을 때 | AI 기능을 끄고, 시스템 설정과 등록·수정 창에 비활성화 문구를 보여준다 |
| 실제 이력서 | Claude도 인사팀이나 법무에 확인하기 전까지 지어낸 이력서만 쓴다 |
| `develop`의 Claude 키 | 넣는다. 합치기 전에 사용자가 직접 넣는다 |

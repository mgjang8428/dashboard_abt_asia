# 작업 현황: yys

`yys`의 세부 진행 상황을 적는다. 팀 전체가 알아야 하는 것은 [`docs/progress.md`](../progress.md)에도 적는다.

## 지금 하는 작업

브랜치 `feature/yys/dashboard-metric`. 명세는 [0016](../specs/0016_dashboard-metric.md)이다.

- [x] `feature/yys/dashboard-widget`에서 브랜치를 만들고 최신 `develop`을 반영함. 전체 검사 통과 (2027-01-03)
- [x] 대시보드 칸 명세의 번호를 0012에서 [0015](../specs/0015_dashboard-widget.md)로 바꿈 (2027-01-03)
- [x] 0016 명세 초안 작성 (2027-01-03)
- [x] 0016의 질문 4개를 정하고 명세 승인 (2027-01-03)
- [x] 1단계 server: 지표 목록, 예시 데이터, 합계 계산, 지표 목록 API
- [x] 2단계 server: 칸에 지표 저장, 칸 API에 숫자 넣기
- [x] 3단계 client: 칸에 숫자와 안내 문구 보여주기
- [x] 4단계 client: 추가·수정 창의 지표 선택
- [x] 전체 검사, `reviewer` 검토, 가짜 서버를 붙인 브라우저 화면 확인 (2027-01-03)
- [ ] 5단계 `yys`가 정제 시트에 `지표` 열 추가 (배포 전)
- [ ] 6단계 push해 배포하고 웹앱에서 확인 (`yys`가 말할 때)

## 할 일

- [ ] 내 배포 환경 추가 (README의 "내 배포 환경 추가하기")
- [ ] 0015: 관리자가 아닌 계정으로 대시보드 보기 확인
- [ ] 0015와 0016을 `develop`에 합치기 전에 `docs/sheet-changes.md`와 README의 시트 표에 시트 변경 적기

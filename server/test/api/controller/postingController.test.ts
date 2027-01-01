import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardListResponse, BoardResponse, PostingListResponse } from '../../../src/api/dto/postingDto.ts'
import { runFilterChain } from '../../../src/api/filter/filterChain.ts'
import type { Handler } from '../../../src/api/types.ts'
import type { SheetClient } from '../../../src/common/sheet/sheetClient.ts'
import { container } from '../../../src/config/container.ts'
import { filterConfig } from '../../../src/config/filterConfig.ts'
import { serverApi } from '../../../src/main.ts'
import { insertApplicant, insertEmployee, insertInvitation, insertPosting, registerFakes, takeLogs } from '../../support/fakes.ts'

describe('postingController', () => {
    describe('목록과 보드의 응답', () => {
        /** 시트에만 있는 값. 응답과 로그에서 찾는다. */
        const SALARY = '연봉-9999만원'
        const MEMO = '메모-비공개내용'
        const MEMO_AT = '2026-12-18T09:00:00+09:00'

        const FORBIDDEN = { status: 403, data: { code: 'FORBIDDEN', message: '지원자를 볼 권한이 없습니다' } }

        /** 모르는 권한 번호는 controller보다 앞의 메뉴 필터에서 거부한다. */
        const NO_MENU = { status: 403, data: { code: 'FORBIDDEN', message: '이 메뉴를 볼 권한이 없습니다' } }

        beforeEach(() => {
            const { cradle } = registerFakes(container)
            insertPosting(cradle, {
                posting_id: 'P-1', title: '공고1', status: '진행', link: 'https://example.com/p1', created_at: '2026-12-01T00:00:00+09:00',
            })
            insertPosting(cradle, { posting_id: 'P-2', title: '공고2', link: 'javascript:alert(1)', created_at: '2026-12-02T00:00:00+09:00' })
            insertPosting(cradle, { posting_id: 'P-9', title: '삭제 공고', deleted_at: '2026-12-20T00:00:00+09:00' })
            // 오늘은 2026-12-22(가짜 시계)
            addApplicant('1', '서류접수', '2026-12-19T10:00:00+09:00', { applied_on: '2026-12-10' })
            addApplicant('2', '오퍼레터', '2026-12-01T10:00:00+09:00', { applied_on: '2026-12-01', interview_round: '2' })
            addApplicant('3', '불합격', '', { applied_on: '2026-12-02', portfolio_link: 'javascript:alert(1)' })
            addApplicant('4', '모름', '')
            addApplicant('5', '평가', '2026-12-20T10:00:00+09:00', { deleted_at: '2026-12-21T00:00:00+09:00' })
            addApplicant('6', '평가', '2026-12-20T10:00:00+09:00', { posting_id: 'P-2' })
        })

        function addApplicant(id: string, stage: string, changedAt: string, values: Parameters<typeof insertApplicant>[1] = {}): void {
            insertApplicant(container.cradle, {
                applicant_id: id,
                name: `지원자${id}`,
                posting_id: 'P-1',
                stage,
                stage_changed_at: changedAt,
                career_summary: '경력',
                resume_link: 'https://example.com/resume',
                desired_salary: SALARY,
                memo: MEMO,
                memo_updated_at: MEMO_AT,
                ...values,
            })
        }

        /** 권한을 가진 사람을 만들고 로그인 토큰을 돌려준다. invitedTo의 공고에는 초대한다. */
        function login(roleId: number, invitedTo: string[] = []): string {
            const { accountService, sessionService } = container.cradle
            const employeeId = insertEmployee(container.cradle, `사람${roleId}`)
            invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
            const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
            return sessionService.create(account_id).accessToken
        }

        const getPostings = (token?: string) => serverApi({ method: 'GET', url: '/postings', token })
        const getBoard = (token?: string, postingId?: string) =>
            serverApi({ method: 'GET', url: '/postings/board', token, params: postingId === undefined ? {} : { posting_id: postingId } })

        function board(token: string, postingId = 'P-1'): BoardResponse {
            const response = getBoard(token, postingId)
            expect(response.status).toBe(200)
            return response.data as BoardResponse
        }

        const applicant = (data: BoardResponse, id: number) => data.applicants.find((item) => item.applicant_id === id)!

        describe('GET /postings', () => {
            it('누구나 200이고 삭제되지 않은 공고를 모두 본다. 초대받은 공고만 지원자를 볼 수 있고, 없앤 권한 4는 목록도 볼 수 없다', () => {
                const cases: [number, string[], [string, boolean][]][] = [
                    [1, [], [['P-1', true], ['P-2', true]]],
                    [2, ['P-1'], [['P-1', true], ['P-2', false]]],
                    [3, ['P-1'], [['P-1', true], ['P-2', false]]],
                    [3, [], [['P-1', false], ['P-2', false]]],
                ]
                for (const [roleId, invitedTo, expected] of cases) {
                    const response = getPostings(login(roleId, invitedTo))

                    expect(response.status).toBe(200)
                    const { postings } = response.data as PostingListResponse
                    expect(postings.map((posting) => [posting.posting_id, posting.can_view_applicants])).toEqual(expected)
                }
                expect(getPostings(login(4, ['P-1']))).toEqual(NO_MENU)
            })

            it('공고 값만 담고 지원자 정보와 면접관 이름은 없다. 웹 주소가 아닌 링크는 null이다', () => {
                const { data } = getPostings(login(1))

                expect(data).toEqual({
                    postings: [
                        {
                            posting_id: 'P-1', title: '공고1', job: '', status: '진행', link: 'https://example.com/p1', can_view_applicants: true,
                            stage_counts: { DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 1 },
                            overdue_count: 1,
                        },
                        {
                            posting_id: 'P-2', title: '공고2', job: '', status: '', link: null, can_view_applicants: true,
                            stage_counts: { DOCUMENT: 0, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 1, ONBOARDING: 0 },
                            overdue_count: 0,
                        },
                    ],
                })
            })
        })

        describe('GET /postings/board', () => {
            it('관리자는 초대가 없어도 모든 공고의 보드를 보고 연봉과 메모를 받는다', () => {
                const token = login(1)
                const data = board(token)

                expect(data.posting).toEqual({ posting_id: 'P-1', title: '공고1', job: '', status: '진행', link: 'https://example.com/p1' })
                expect(data.interviewer_count).toBe(0)
                expect(data.invitations).toEqual([])
                expect(data.excluded_count).toBe(1)
                expect(applicant(data, 1)).toEqual({
                    applicant_id: 1,
                    name: '지원자1',
                    stage: 'DOCUMENT',
                    interview_round: 1,
                    applied_on: '2026-12-10',
                    career_summary: '경력',
                    portfolio_link: '',
                    resume_link: 'https://example.com/resume',
                    days_in_stage: 3,
                    is_overdue: true,
                    desired_salary: SALARY,
                    memo: MEMO,
                    memo_updated_at: MEMO_AT,
                    email: '',
                    phone: '',
                    skills: [],
                    source_applicant_id: null,
                    updated_at: '',
                })
                expect(applicant(data, 2)).toMatchObject({ days_in_stage: 21, is_overdue: false, interview_round: 2 })
                expect(applicant(data, 3)).toMatchObject({ days_in_stage: null, is_overdue: false, portfolio_link: null })
                expect(board(token, 'P-2').posting.link).toBeNull()
            })

            it('다른 공고의 지원자, 삭제된 지원자, 단계를 모르는 지원자는 없고 며칠째가 큰 순서다', () => {
                expect(board(login(1)).applicants.map((item) => item.applicant_id)).toEqual([2, 1, 3])
            })

            it('초대받은 C레벨은 연봉을 받고 memo, excluded_count 필드가 없다', () => {
                const data = board(login(2, ['P-1']))

                expect(data).not.toHaveProperty('excluded_count')
                for (const item of data.applicants) {
                    expect(item.desired_salary).toBe(SALARY)
                    expect(item.resume_link).toBe('https://example.com/resume')
                    expect(item).not.toHaveProperty('memo')
                    expect(item).not.toHaveProperty('memo_updated_at')
                    expect(item).toHaveProperty('days_in_stage')
                    expect(item).toHaveProperty('is_overdue')
                }
                expect(JSON.stringify(data)).not.toContain(MEMO)
                expect(JSON.stringify(data)).not.toContain(MEMO_AT)
            })

            it('초대받은 일반의 응답에는 연봉·메모·이력서의 값도 필드도 없고, 경력 요약과 포트폴리오는 있다', () => {
                addApplicant('7', '평가', '2026-12-20T10:00:00+09:00', { portfolio_link: 'https://example.com/portfolio' })

                const data = board(login(3, ['P-1']))

                expect(data.interviewer_count).toBe(1)
                expect(data).not.toHaveProperty('invitations')
                expect(applicant(data, 7)).toMatchObject({ career_summary: '경력', portfolio_link: 'https://example.com/portfolio' })
                expect(data).not.toHaveProperty('excluded_count')
                for (const item of data.applicants) {
                    expect(item).not.toHaveProperty('desired_salary')
                    expect(item).not.toHaveProperty('memo')
                    expect(item).not.toHaveProperty('memo_updated_at')
                    expect(item).not.toHaveProperty('resume_link')
                    expect(item).toHaveProperty('career_summary')
                    expect(item).toHaveProperty('portfolio_link')
                }
                const json = JSON.stringify(data)
                for (const secret of [SALARY, MEMO, MEMO_AT, 'https://example.com/resume', 'resume_link', 'desired_salary', 'memo', 'excluded_count']) {
                    expect(json, secret).not.toContain(secret)
                }
            })

            it('초대받은 일반에게는 입사 프로세스 단계의 며칠째·주황이 없고, 그 카드는 순서에서도 뒤에 둔다', () => {
                const data = board(login(3, ['P-1']))

                expect(applicant(data, 2)).not.toHaveProperty('days_in_stage')
                expect(applicant(data, 2)).not.toHaveProperty('is_overdue')
                expect(applicant(data, 1)).toMatchObject({ days_in_stage: 3, is_overdue: true })
                expect(applicant(data, 3)).toMatchObject({ days_in_stage: null, is_overdue: false })
                // 며칠째가 없는 카드끼리는 지원일 순
                expect(data.applicants.map((item) => item.applicant_id)).toEqual([1, 2, 3])
            })

            it.each(['입사프로세스', '오퍼레터', '입사확정'])(
                '시트의 값이 "%s"면 일반에게만 며칠째·주황을 빼고, 관리자와 C레벨에게는 보낸다', (stage) => {
                    addApplicant('7', stage, '2026-12-20T10:00:00+09:00')

                    const general = applicant(board(login(3, ['P-1'])), 7)
                    expect(general.stage).toBe('ONBOARDING')
                    expect(general).not.toHaveProperty('days_in_stage')
                    expect(general).not.toHaveProperty('is_overdue')
                    for (const token of [login(1), login(2, ['P-1'])]) {
                        expect(applicant(board(token), 7)).toMatchObject({ stage: 'ONBOARDING', days_in_stage: 2, is_overdue: false })
                    }
                })

            it('보류는 보드와 인원 수에서 빠지고 관리자의 excluded_count에 들어간다', () => {
                addApplicant('7', '보류', '2026-12-20T10:00:00+09:00')
                const token = login(1)

                const data = board(token)

                expect(data.excluded_count).toBe(2)
                expect(applicant(data, 7)).toBeUndefined()
                expect((getPostings(token).data as PostingListResponse).postings[0].stage_counts)
                    .toEqual({ DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, ONBOARDING: 1 })
            })

            it.each([
                ['C레벨', 2],
                ['일반', 3],
            ])('%s은 초대가 없거나, 삭제됐거나, 다른 공고의 것이면 403이고 지원자 정보가 없다', (_name, roleId) => {
                const notInvited = login(roleId)
                const otherPosting = login(roleId, ['P-2'])
                const canceled = login(roleId)
                const employeeId = Number(container.cradle.employeeSheet.read().rows.at(-1)!.record.직원_id)
                insertInvitation(container.cradle, 'P-1', employeeId, '2026-12-21T00:00:00+09:00')

                for (const token of [notInvited, otherPosting, canceled]) {
                    expect(getBoard(token, 'P-1')).toEqual(FORBIDDEN)
                }
            })

            it('없앤 권한 4는 초대가 있어도, 공고가 없어도 403이다', () => {
                const token = login(4, ['P-1'])

                expect(getBoard(token, 'P-1')).toEqual(NO_MENU)
                expect(getBoard(token, 'P-없음')).toEqual(NO_MENU)
            })

            it('초대를 삭제하면 다음 요청부터 보드는 403이다', () => {
                const token = login(3, ['P-1'])
                expect(getBoard(token, 'P-1').status).toBe(200)
                const { invitationSheet } = container.cradle
                const { record } = invitationSheet.read().rows[0]
                invitationSheet.update('초대_id', { ...record, 삭제시각: '2026-12-21T00:00:00+09:00' })

                expect(getBoard(token, 'P-1')).toEqual(FORBIDDEN)
            })

            it('모르는 권한은 초대가 있어도, 공고가 없어도 403이다', () => {
                // 권한 탭에 없는 번호는 계정을 만든 뒤 시트에서 바꾼다
                const token = login(3, ['P-1'])
                const { accountSheet } = container.cradle
                const { record } = accountSheet.read().rows.at(-1)!
                accountSheet.update('계정_id', { ...record, 권한_id: '99' })

                expect(getBoard(token, 'P-1')).toEqual(NO_MENU)
                expect(getBoard(token, 'P-없음')).toEqual(NO_MENU)
            })

            it('거부하면 메일, 성명, 계정 번호 없이 WARN을 남긴다', () => {
                const token = login(3)
                const warn = vi.spyOn(container.cradle.logger, 'warn')

                getBoard(token, 'P-1')

                expect(warn.mock.calls).toEqual([['지원자 조회 거부']])
                warn.mockRestore()
            })

            it('posting_id가 없으면 400이다. 일반 권한이어도 403보다 먼저다', () => {
                for (const token of [login(1), login(3)]) {
                    expect(getBoard(token)).toMatchObject({ status: 400 })
                    expect(getBoard(token, '')).toMatchObject({ status: 400 })
                    expect(serverApi({ method: 'GET', url: '/postings/board', token })).toMatchObject({ status: 400 })
                }
            })

            it.each(['P-없음', 'P-9'])('없거나 삭제된 공고(%s)는 400 "공고가 없습니다"다', (postingId) => {
                for (const token of [login(1), login(2, [postingId]), login(3)]) {
                    expect(getBoard(token, postingId)).toEqual({ status: 400, data: { code: 'INVALID', message: '공고가 없습니다' } })
                }
            })

            it('단계를 알 수 없는 지원자는 번호만 로그에 남긴다', () => {
                const token = login(1)
                container.cradle.logger.take()
                const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

                board(token)

                expect(warnOnce.mock.calls).toEqual([['지원자 4번: 현재_단계 값을 알 수 없습니다']])
                warnOnce.mockRestore()
            })

            it('로그에 이름, 연봉, 메모, 링크, 메일을 남기지 않는다', () => {
                const tokens = [login(1), login(2, ['P-1']), login(3, ['P-1']), login(3)]
                takeLogs(container.cradle)
                const messages: string[] = []
                for (const method of ['debug', 'info', 'warn', 'warnOnce', 'error'] as const) {
                    vi.spyOn(container.cradle.logger, method).mockImplementation((message: string) => { messages.push(message) })
                }

                for (const token of tokens) {
                    getPostings(token)
                    getBoard(token, 'P-1')
                }

                expect(messages).toContain('지원자 조회 거부')
                for (const secret of ['지원자1', '사람', SALARY, MEMO, 'http', '@']) {
                    expect(messages.join('\n'), secret).not.toContain(secret)
                }
                vi.restoreAllMocks()
            })
        })

        describe('GET /postings/boards', () => {
            beforeEach(() => {
                insertPosting(container.cradle, {
                    posting_id: 'P-3', title: '마감 공고', status: '마감', created_at: '2026-11-01T00:00:00+09:00',
                })
                addApplicant('7', '평가', '2026-12-20T10:00:00+09:00', { posting_id: 'P-3', email: 'applicant@example.com' })
                addApplicant('8', '평가', '2026-12-20T10:00:00+09:00', { posting_id: 'P-9' })
            })

            const getBoards = (token?: string) => serverApi({ method: 'GET', url: '/postings/boards', token })

            function boards(token: string): BoardResponse[] {
                const response = getBoards(token)
                expect(response.status).toBe(200)
                return (response.data as BoardListResponse).boards
            }

            const ids = (list: BoardResponse[]) => list.map((item) => item.posting.posting_id)

            /** 탭마다 시트를 읽은 횟수를 센다. 부른 뒤에 센 것만 담는다. */
            function watchReads() {
                const { accountSheet, postingSheet, invitationSheet, applicantSheet, employeeSheet } = container.cradle
                const sheets = {
                    account: accountSheet, posting: postingSheet, invitation: invitationSheet,
                    applicant: applicantSheet, employee: employeeSheet,
                }
                const spies = Object.entries(sheets).map(([name, sheet]) => [name, [
                    vi.spyOn(sheet, 'read'), vi.spyOn(sheet, 'readColumns'), vi.spyOn(sheet, 'readRows'),
                ]] as const)
                return () => Object.fromEntries(spies.map(([name, methods]) =>
                    [name, methods.reduce((sum, spy) => sum + spy.mock.calls.length, 0)]))
            }

            it.each([
                ['관리자', 1, [], ['P-2', 'P-1', 'P-3']],
                ['초대받은 C레벨', 2, ['P-1', 'P-3', 'P-9'], ['P-1', 'P-3']],
                ['초대받은 일반', 3, ['P-1', 'P-3', 'P-9'], ['P-1', 'P-3']],
            ])('%s의 각 보드는 GET /postings/board의 응답과 같고, 삭제·초대받지 않은 공고는 없고 마감 공고는 있다', (_name, roleId, invitedTo, expected) => {
                const token = login(roleId, invitedTo)

                const list = boards(token)

                expect(ids(list)).toEqual(expected)
                for (const item of list) {
                    // 필드가 더 있거나 빠진 것까지 비교한다
                    expect(item).toStrictEqual(board(token, item.posting.posting_id))
                }
            })

            it('초대받은 일반의 응답에는 연봉·메모·메일·이력서가 없고 입사 프로세스의 기간도 없다', () => {
                const admin = login(1)
                const token = login(3, ['P-1', 'P-2', 'P-3'])
                addApplicant('9', '오퍼레터', '2026-12-01T10:00:00+09:00', { posting_id: 'P-3', email: 'other@example.com' })
                // 관리자의 응답에는 있는 값이어야 확인이 된다
                expect(JSON.stringify(boards(admin))).toContain('applicant@example.com')

                const list = boards(token)

                expect(list).toHaveLength(3)
                const json = JSON.stringify(list)
                for (const secret of [
                    SALARY, MEMO, MEMO_AT, 'https://example.com/resume', '@', 'resume_link', 'desired_salary', 'memo',
                    'email', 'updated_at', 'invitations', 'excluded_count',
                ]) {
                    expect(json, secret).not.toContain(secret)
                }
                const onboarding = list.flatMap((item) => item.applicants).filter((item) => item.stage === 'ONBOARDING')
                expect(onboarding.map((item) => item.applicant_id).sort()).toEqual([2, 9])
                for (const item of onboarding) {
                    expect(item).not.toHaveProperty('days_in_stage')
                    expect(item).not.toHaveProperty('is_overdue')
                }
            })

            it.each([
                ['C레벨', 2],
                ['일반', 3],
            ])('초대받지 않은 %s은 200과 빈 목록이고 지원자와 직원 탭을 읽지 않는다', (_name, roleId) => {
                const token = login(roleId)
                const reads = watchReads()

                expect(getBoards(token)).toEqual({ status: 200, data: { boards: [] } })
                expect(reads()).toEqual({ account: 1, posting: 1, invitation: 1, applicant: 0, employee: 0 })
            })

            it.each([
                ['관리자', 1, 2],
                ['초대받은 C레벨', 2, 1],
                ['초대받은 일반', 3, 1],
            ])('%s은 보드 하나든 전체든 공고·초대·지원자·직원을 한 번씩만 읽고, 공고가 늘어도 같다', (_name, roleId, account) => {
                const token = login(roleId, ['P-1', 'P-2', 'P-3', 'P-4'])
                const expected = { account, posting: 1, invitation: 1, applicant: 1, employee: 1 }
                const reads = watchReads()
                const count = (request: () => unknown) => {
                    vi.clearAllMocks()
                    request()
                    return reads()
                }

                expect(count(() => board(token))).toEqual(expected)
                expect(count(() => boards(token))).toEqual(expected)
                insertPosting(container.cradle, { posting_id: 'P-4', title: '넷째 공고' })
                expect(count(() => boards(token))).toEqual(expected)
                expect(boards(token)).toHaveLength(4)
            })

            it('로그인하지 않으면 401이고, 메뉴가 꺼졌거나 모르는 권한이면 403이다. 메뉴가 켜진 C레벨과 일반은 200이다', () => {
                const admin = login(1)
                const tokens = [login(2, ['P-1']), login(3, ['P-1'])]
                expect(getBoards().status).toBe(401)
                expect(getBoards(login(4, ['P-1']))).toEqual(NO_MENU)
                expect(tokens.map((token) => getBoards(token).status)).toEqual([200, 200])

                for (const roleId of [2, 3]) {
                    serverApi({ method: 'PUT', url: '/admin/menu-access', token: admin, data: { role_id: roleId, menu: 'recruit', enabled: false } })
                }

                for (const token of tokens) {
                    expect(getBoards(token)).toEqual(NO_MENU)
                }
            })

            it('초대를 취소하면 그 공고가 boards에서 빠진다', () => {
                const admin = login(1)
                const token = login(3, ['P-1', 'P-3'])
                expect(ids(boards(token))).toEqual(['P-1', 'P-3'])
                const invitationId = boards(admin).find((item) => item.posting.posting_id === 'P-1')!.invitations![0].invitation_id

                const canceled = serverApi({
                    method: 'DELETE', url: '/admin/invitations', token: admin, params: { invitation_id: String(invitationId) },
                })

                expect(canceled.status).toBe(200)
                expect(ids(boards(token))).toEqual(['P-3'])
            })

            it('시트의 쓰기 메서드를 실행하지 않는다', () => {
                const tokens = [login(1), login(2, ['P-1']), login(3, ['P-1']), login(3)]
                const { cradle } = container
                const methods = [
                    'insert', 'insertAll', 'append', 'appendAll', 'update', 'updateAll', 'updateRow', 'delete', 'deleteRows',
                ] as const
                const writes = [
                    cradle.postingSheet, cradle.applicantSheet, cradle.invitationSheet, cradle.employeeSheet, cradle.accountSheet,
                    cradle.stageHistorySheet,
                ].flatMap((sheet) => methods.map((method) => vi.spyOn(sheet, method)))

                for (const token of tokens) {
                    boards(token)
                }

                expect(writes.filter((spy) => spy.mock.calls.length > 0)).toEqual([])
            })
        })

        it('로그인하지 않으면 두 API 모두 401이고 controller를 실행하지 않는다', () => {
            const controller = vi.fn<Handler>()
            const config = { ...filterConfig, routes: { 'GET /postings': controller, 'GET /postings/board': controller } }

            for (const url of ['/postings', '/postings/board']) {
                expect(runFilterChain({ method: 'GET', url }, config).status).toBe(401)
            }
            expect(controller).not.toHaveBeenCalled()
            expect(getPostings().status).toBe(401)
            expect(getBoard(undefined, 'P-1').status).toBe(401)
        })

        it('두 API를 불러도 시트의 쓰기 메서드를 한 번도 실행하지 않는다', () => {
            const tokens = [login(1), login(2, ['P-1']), login(3, ['P-1']), login(3)]
            const { cradle } = container
            const sheets: SheetClient[] = [
                cradle.postingSheet,
                cradle.applicantSheet,
                cradle.invitationSheet,
                cradle.employeeSheet,
                cradle.accountSheet,
                cradle.roleSheet,
                cradle.sessionSheet,
            ]
            const writes = ['insert', 'append', 'update', 'updateRow', 'delete', 'deleteRows', 'deleteAllRows'] as const
            const spies = sheets.flatMap((sheet) => writes.map((method) => vi.spyOn(sheet, method)))

            const statuses = tokens.flatMap((token) => [getPostings(token).status, getBoard(token, 'P-1').status])

            expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 403])
            for (const spy of spies) {
                expect(spy).not.toHaveBeenCalled()
            }
        })
    })

    describe('GET /postings의 인원 수, 주황 개수, 순서', () => {
        /** 오늘(가짜 시계)은 2026-12-22. */
        const daysAgo = (days: number) => `${new Date(Date.UTC(2026, 11, 22 - days)).toISOString().slice(0, 10)}T09:00:00+09:00`

        const STAGES = ['DOCUMENT', 'INTERVIEW_REQUEST', 'INTERVIEW_DONE', 'ONBOARDING']
        const NO_APPLICANTS = Object.fromEntries(STAGES.map((stage) => [stage, 0]))

        let applicantCount: number

        beforeEach(() => {
            registerFakes(container)
            applicantCount = 0
        })

        /** 등록일이 클수록 최신 공고다. */
        function addPosting(postingId: string, status = '진행', createdDay = 1): void {
            insertPosting(container.cradle, {
                posting_id: postingId, title: postingId, status, created_at: `2026-12-${String(createdDay).padStart(2, '0')}T00:00:00+09:00`,
            })
        }

        /** 지원자를 넣고 번호를 반환한다. */
        function addApplicant(postingId: string, stage: string, days: number, values: Parameters<typeof insertApplicant>[1] = {}): string {
            const applicant_id = String(applicantCount += 1)
            insertApplicant(container.cradle, { applicant_id, posting_id: postingId, stage, stage_changed_at: daysAgo(days), ...values })
            return applicant_id
        }

        function changeStageChangedAt(applicantId: string, days: number): void {
            const { applicantSheet } = container.cradle
            const { record } = applicantSheet.read().rows.find((row) => row.record.지원자_id === applicantId)!
            applicantSheet.update('지원자_id', { ...record, 단계_변경시각: daysAgo(days) })
        }

        /** 권한을 가진 사람을 만들고 로그인 토큰을 돌려준다. invitedTo의 공고에는 초대한다. */
        function login(roleId: number, invitedTo: string[] = []): string {
            const { accountService, sessionService } = container.cradle
            const employeeId = insertEmployee(container.cradle)
            invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
            const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
            return sessionService.create(account_id).accessToken
        }

        function list(token: string): PostingListResponse['postings'] {
            const response = serverApi({ method: 'GET', url: '/postings', token })
            expect(response.status).toBe(200)
            return (response.data as PostingListResponse).postings
        }

        const ids = (token: string) => list(token).map((posting) => posting.posting_id)

        it('초대와 상관없이 어느 권한이든 삭제되지 않은 공고를 모두 본다', () => {
            addPosting('P-1')
            addPosting('P-2', '마감')
            insertPosting(container.cradle, { posting_id: 'P-9', deleted_at: daysAgo(1) })

            for (const roleId of [1, 2, 3]) {
                expect(ids(login(roleId))).toEqual(['P-1', 'P-2'])
            }
            expect(serverApi({ method: 'GET', url: '/postings', token: login(4) }).status).toBe(403)
            expect(ids(login(3, ['P-2', 'P-9']))).toEqual(['P-1', 'P-2'])
        })

        it('인원 수와 주황 개수는 보드의 칸별 인원 수, 주황 지원자 수와 같다', () => {
            addPosting('P-1')
            addPosting('P-2')
            addApplicant('P-1', '서류접수', 3)
            addApplicant('P-1', '서류접수', 2)
            addApplicant('P-1', '면접요청', 4)
            addApplicant('P-1', '면접완료', 8)
            addApplicant('P-1', '평가', 30)
            addApplicant('P-1', '오퍼레터', 30)
            addApplicant('P-1', '입사확정', 30)
            addApplicant('P-1', '입사 프로세스', 30)
            addApplicant('P-1', '보류', 30)
            addApplicant('P-1', '불합격', 30)
            addApplicant('P-1', '모름', 30)
            addApplicant('P-1', '서류접수', 30, { deleted_at: daysAgo(1) })

            for (const token of [login(1), login(2, ['P-1', 'P-2']), login(3, ['P-1', 'P-2'])]) {
                const [first, second] = list(token)
                const response = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: 'P-1' } })
                const { applicants } = response.data as BoardResponse

                expect(first.posting_id).toBe('P-1')
                expect(first.stage_counts).toEqual(Object.fromEntries(
                    STAGES.map((stage) => [stage, applicants.filter((applicant) => applicant.stage === stage).length])))
                expect(first.stage_counts).toEqual({ DOCUMENT: 2, INTERVIEW_REQUEST: 1, INTERVIEW_DONE: 2, ONBOARDING: 3 })
                expect(first.overdue_count).toBe(applicants.filter((applicant) => applicant.is_overdue).length)
                expect(first.overdue_count).toBe(4)
                expect(second).toMatchObject({ posting_id: 'P-2', stage_counts: NO_APPLICANTS, overdue_count: 0 })
            }
        })

        it('볼 수 없는 공고에는 인원 수 필드가 없고, 어떤 권한에도 순서를 정하는 값은 없다', () => {
            addPosting('P-1')
            addPosting('P-2')
            addApplicant('P-1', '서류접수', 3)
            addApplicant('P-2', '서류접수', 3)
            const base = ['posting_id', 'title', 'job', 'status', 'link', 'can_view_applicants']

            for (const posting of list(login(3))) {
                expect(Object.keys(posting)).toEqual(base)
            }
            for (const roleId of [2, 3]) {
                const [invited, notInvited] = list(login(roleId, ['P-1']))
                expect(Object.keys(invited)).toEqual([...base, 'stage_counts', 'overdue_count'])
                expect(Object.keys(notInvited)).toEqual(base)
            }
            for (const token of [login(1), login(3, ['P-1', 'P-2'])]) {
                for (const posting of list(token)) {
                    expect(Object.keys(posting)).toEqual([...base, 'stage_counts', 'overdue_count'])
                }
            }
        })

        it('진행, 그 외, 마감 순이고 주황이 많아도 상태를 넘지 않는다', () => {
            addPosting('CLOSED', '마감', 4)
            addPosting('OTHER', '작성중', 3)
            addPosting('EMPTY', '', 2)
            addPosting('OPEN', '진행'.normalize('NFD'), 1)
            addApplicant('CLOSED', '서류접수', 30)
            addApplicant('CLOSED', '서류접수', 30)
            addApplicant('OTHER', '서류접수', 30)

            expect(ids(login(1))).toEqual(['OPEN', 'OTHER', 'EMPTY', 'CLOSED'])
        })

        it('같은 상태에서는 주황 개수, 가장 오래 멈춘 주황 카드, 등록시각 순이다', () => {
            addPosting('NONE_OLD', '진행', 1)
            addPosting('NONE_NEW', '진행', 2)
            addPosting('ONE_SHORT', '진행', 6)
            addPosting('ONE_LONG', '진행', 3)
            addPosting('TWO', '진행', 4)
            addApplicant('ONE_SHORT', '서류접수', 5)
            // 주황이 아닌 카드의 날짜는 쓰지 않는다
            addApplicant('ONE_SHORT', '입사프로세스', 30)
            addApplicant('ONE_LONG', '서류접수', 9)
            addApplicant('TWO', '서류접수', 3)
            addApplicant('TWO', '서류접수', 3)

            expect(ids(login(1))).toEqual(['TWO', 'ONE_LONG', 'ONE_SHORT', 'NONE_NEW', 'NONE_OLD'])
        })

        it('지원자를 볼 수 있는 공고가 먼저다', () => {
            addPosting('NOT_INVITED', '진행', 2)
            addPosting('INVITED', '진행', 1)

            expect(ids(login(2, ['INVITED']))).toEqual(['INVITED', 'NOT_INVITED'])
        })

        it('볼 수 없는 공고의 지원자가 바뀌어도 C레벨과 일반의 순서가 그대로다', () => {
            addPosting('P-1', '진행', 1)
            addPosting('P-2', '진행', 2)
            addPosting('P-3', '진행', 3)
            const hidden = addApplicant('P-1', '서류접수', 0)
            const tokens = [login(2, ['P-3']), login(3, ['P-3'])]
            const before = tokens.map(list)

            changeStageChangedAt(hidden, 30)
            addApplicant('P-1', '서류접수', 30)
            addApplicant('P-2', '면접완료', 30)

            expect(tokens.map(list)).toEqual(before)
            expect(before.map((postings) => postings.map((posting) => posting.posting_id)))
                .toEqual([['P-3', 'P-2', 'P-1'], ['P-3', 'P-2', 'P-1']])
        })

        it('입사 프로세스 지원자의 단계 변경 시각이 바뀌어도 초대받은 일반의 순서와 개수가 그대로다', () => {
            addPosting('P-1', '진행', 1)
            addPosting('P-2', '진행', 2)
            const onboarding = addApplicant('P-1', '입사프로세스', 0)
            addApplicant('P-1', '서류접수', 5)
            addApplicant('P-2', '서류접수', 5)
            const token = login(3, ['P-1', 'P-2'])
            const before = list(token)

            changeStageChangedAt(onboarding, 90)

            expect(list(token)).toEqual(before)
        })

        it('지원자 시트를 한 번만 읽고, 볼 수 있는 공고가 없으면 읽지 않는다', () => {
            addPosting('P-1')
            addPosting('P-2')
            addApplicant('P-1', '서류접수', 1)
            const { applicantSheet } = container.cradle
            const read = vi.spyOn(applicantSheet, 'read')
            const readColumns = vi.spyOn(applicantSheet, 'readColumns')
            const readRows = vi.spyOn(applicantSheet, 'readRows')

            for (const token of [login(1), login(2, ['P-1', 'P-2']), login(3, ['P-1', 'P-2'])]) {
                read.mockClear()
                list(token)
                expect(read).toHaveBeenCalledTimes(1)
            }
            read.mockClear()
            for (const token of [login(2), login(3)]) {
                list(token)
            }
            expect(serverApi({ method: 'GET', url: '/postings', token: login(4) }).status).toBe(403)
            expect(read).not.toHaveBeenCalled()
            expect(readColumns).not.toHaveBeenCalled()
            expect(readRows).not.toHaveBeenCalled()
        })

        it('목록의 인원 수를 셀 때도 단계를 모르는 지원자는 번호만 로그에 남긴다', () => {
            addPosting('P-1')
            const unknown = addApplicant('P-1', '모름', 1, { name: '비밀이름' })
            const token = login(1)
            const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

            expect(list(token)[0].stage_counts).toEqual(NO_APPLICANTS)
            expect(warnOnce.mock.calls).toEqual([[`지원자 ${unknown}번: 현재_단계 값을 알 수 없습니다`]])
            warnOnce.mockRestore()
        })
    })

    describe('공고의 직무와 번호', () => {
        beforeEach(() => {
            const { cradle } = registerFakes(container)
            insertPosting(cradle, { posting_id: '1', title: '공고1', job: 'MD', status: '진행', created_at: '2026-12-03T00:00:00+09:00' })
            insertPosting(cradle, { posting_id: '2', title: '공고2', status: '진행', created_at: '2026-12-02T00:00:00+09:00' })
            insertPosting(cradle, { posting_id: 'N001', title: '공고3', job: '디자이너', status: '진행', created_at: '2026-12-01T00:00:00+09:00' })
            insertApplicant(cradle, { applicant_id: '1', posting_id: 'N001', name: '지원자1', stage: '서류접수' })
        })

        /** 권한을 가진 사람을 만들고 로그인 토큰을 돌려준다. invitedTo의 공고에는 초대한다. */
        function login(roleId: number, invitedTo: string[] = []): string {
            const { accountService, sessionService } = container.cradle
            const employeeId = insertEmployee(container.cradle)
            invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
            const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
            return sessionService.create(account_id).accessToken
        }

        function get<T>(url: string, token: string, params: Record<string, string> = {}): T {
            const response = serverApi({ method: 'GET', url, token, params })
            expect(response.status).toBe(200)
            return response.data as T
        }

        const jobs = (postings: { posting_id: string; job: string }[]) =>
            Object.fromEntries(postings.map((posting) => [posting.posting_id, posting.job]))

        it.each([
            ['관리자', 1],
            ['초대받은 C레벨', 2],
            ['초대받은 일반', 3],
        ])('%s에게 세 API의 job이 시트의 직무와 같고, 빈 칸이면 빈 문자열이다', (_name, roleId) => {
            const ids = ['1', '2', 'N001']
            const token = login(roleId, roleId === 1 ? [] : ids)
            const expected = { 1: 'MD', 2: '', N001: '디자이너' }

            const { postings } = get<PostingListResponse>('/postings', token)
            const boards = ids.map((posting_id) => get<BoardResponse>('/postings/board', token, { posting_id }))
            const all = get<BoardListResponse>('/postings/boards', token)

            expect(jobs(postings)).toEqual(expected)
            expect(jobs(boards.map((board) => board.posting))).toEqual(expected)
            expect(jobs(all.boards.map((board) => board.posting))).toEqual(expected)
        })

        it('공고_id가 N001이어도 목록과 보드가 나온다', () => {
            const token = login(1)

            const { postings } = get<PostingListResponse>('/postings', token)
            const board = get<BoardResponse>('/postings/board', token, { posting_id: 'N001' })
            const all = get<BoardListResponse>('/postings/boards', token)

            expect(postings.map((posting) => posting.posting_id)).toContain('N001')
            expect(board.posting.posting_id).toBe('N001')
            expect(board.applicants.map((applicant) => applicant.applicant_id)).toEqual([1])
            expect(all.boards.find((item) => item.posting.posting_id === 'N001')?.applicants).toHaveLength(1)
        })
    })

    describe('GET /postings/body', () => {
        /** 시트의 본문 칸에만 있는 값. */
        const BODY = '<p>본문-첫째공고</p>'
        const OTHER_BODY = '<p>본문-둘째공고</p>'

        const NO_POSTING = { status: 400, data: { code: 'INVALID', message: '공고가 없습니다' } }

        beforeEach(() => {
            const { cradle } = registerFakes(container)
            // 같은 공고_id의 삭제된 행이 위에 있다
            insertPosting(cradle, { posting_id: 'P-1', body_html: '<p>삭제된 행</p>', deleted_at: '2026-12-20T00:00:00+09:00' })
            insertPosting(cradle, { posting_id: 'P-1', body_html: BODY })
            insertPosting(cradle, { posting_id: 'P-1', body_html: '<p>겹친 행</p>' })
            insertPosting(cradle, { posting_id: 'P-2', body_html: OTHER_BODY })
            insertPosting(cradle, { posting_id: 'P-3' })
            insertPosting(cradle, { posting_id: 'P-9', body_html: BODY, deleted_at: '2026-12-20T00:00:00+09:00' })
        })

        /** 권한을 가진 사람을 만들고 로그인 토큰을 돌려준다. invitedTo의 공고에는 초대한다. */
        function login(roleId: number, invitedTo: string[] = []): string {
            const { accountService, sessionService } = container.cradle
            const employeeId = insertEmployee(container.cradle)
            invitedTo.forEach((postingId) => insertInvitation(container.cradle, postingId, employeeId))
            const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
            return sessionService.create(account_id).accessToken
        }

        const getBody = (token?: string, postingId?: string) =>
            serverApi({ method: 'GET', url: '/postings/body', token, params: postingId === undefined ? {} : { posting_id: postingId } })

        it.each([
            ['관리자', 1],
            ['C레벨', 2],
            ['일반', 3],
        ])('%s은 초대가 없어도 삭제되지 않은 공고의 본문을 읽는다', (_name, roleId) => {
            const token = login(roleId)

            expect(getBody(token, 'P-1')).toEqual({ status: 200, data: { body_html: BODY } })
            expect(getBody(token, 'P-2')).toEqual({ status: 200, data: { body_html: OTHER_BODY } })
        })

        it('없앤 권한 4는 초대가 있어도 본문을 읽지 못한다', () => {
            expect(getBody(login(4, ['P-1']), 'P-1')).toEqual({ status: 403, data: { code: 'FORBIDDEN', message: '이 메뉴를 볼 권한이 없습니다' } })
        })

        it('본문이 비어 있으면 빈 문자열이다', () => {
            expect(getBody(login(1), 'P-3')).toEqual({ status: 200, data: { body_html: '' } })
        })

        it('초대받지 않은 일반은 목록과 본문은 보고 지원자 보드는 403이다', () => {
            const token = login(3)

            const list = serverApi({ method: 'GET', url: '/postings', token })
            const board = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: 'P-1' } })

            expect((list.data as PostingListResponse).postings.map((posting) => posting.posting_id)).toContain('P-1')
            expect(getBody(token, 'P-1')).toEqual({ status: 200, data: { body_html: BODY } })
            expect(board).toEqual({ status: 403, data: { code: 'FORBIDDEN', message: '지원자를 볼 권한이 없습니다' } })
        })

        it('posting_id가 없으면 400이다', () => {
            const token = login(1)

            expect(getBody(token)).toMatchObject({ status: 400 })
            expect(getBody(token, '')).toMatchObject({ status: 400 })
        })

        it.each(['P-없음', 'P-9'])('없거나 삭제된 공고(%s)는 400 "공고가 없습니다"다', (postingId) => {
            for (const token of [login(1), login(2), login(3, [postingId])]) {
                expect(getBody(token, postingId)).toEqual(NO_POSTING)
            }
        })

        it('필요한 그 행만 읽고 시트 전체를 읽지 않는다', () => {
            const token = login(3)
            const { postingSheet } = container.cradle
            const read = vi.spyOn(postingSheet, 'read')
            const readColumns = vi.spyOn(postingSheet, 'readColumns')
            const readRows = vi.spyOn(postingSheet, 'readRows')

            getBody(token, 'P-1')

            expect(read).not.toHaveBeenCalled()
            expect(readColumns.mock.calls.flatMap(([columns]) => columns)).not.toContain('본문_html')
            // 삭제된 행(2행) 다음의 3행
            expect(readRows.mock.calls).toEqual([[[3]]])
        })

        it('행을 찾은 뒤 시트의 행이 밀리면 다른 공고의 본문을 주지 않는다', () => {
            const token = login(3)
            const { postingSheet } = container.cradle
            const readRows = postingSheet.readRows
            vi.spyOn(postingSheet, 'readRows').mockImplementation(() => readRows([5]))

            expect(getBody(token, 'P-1')).toEqual(NO_POSTING)
        })

        it('GET /postings와 GET /postings/board는 본문을 읽지도 보내지도 않는다', () => {
            const token = login(1)
            const { postingSheet } = container.cradle
            const read = vi.spyOn(postingSheet, 'read')
            const readColumns = vi.spyOn(postingSheet, 'readColumns')
            const readRows = vi.spyOn(postingSheet, 'readRows')

            const list = serverApi({ method: 'GET', url: '/postings', token })
            const board = serverApi({ method: 'GET', url: '/postings/board', token, params: { posting_id: 'P-1' } })

            expect([list.status, board.status]).toEqual([200, 200])
            for (const secret of ['body_html', '본문-']) {
                expect(JSON.stringify([list, board]), secret).not.toContain(secret)
            }
            expect(read).not.toHaveBeenCalled()
            expect(readRows).not.toHaveBeenCalled()
            expect(readColumns.mock.calls.flatMap(([columns]) => columns)).not.toContain('본문_html')
        })

        it('로그에 본문을 남기지 않는다', () => {
            const tokens = [login(1), login(3)]
            const messages: string[] = []
            for (const method of ['debug', 'info', 'warn', 'warnOnce', 'error'] as const) {
                vi.spyOn(container.cradle.logger, method).mockImplementation((message: string) => { messages.push(message) })
            }

            const statuses = tokens.map((token) => getBody(token, 'P-1').status)

            expect(statuses).toEqual([200, 200])
            expect(messages.length).toBeGreaterThan(0)
            expect(messages.join('\n')).not.toContain('본문-')
            vi.restoreAllMocks()
        })

        it('로그인하지 않으면 401이고 controller를 실행하지 않는다', () => {
            const controller = vi.fn<Handler>()
            const config = { ...filterConfig, routes: { 'GET /postings/body': controller } }

            expect(runFilterChain({ method: 'GET', url: '/postings/body' }, config).status).toBe(401)
            expect(controller).not.toHaveBeenCalled()
            expect(getBody(undefined, 'P-1').status).toBe(401)
        })
    })
})

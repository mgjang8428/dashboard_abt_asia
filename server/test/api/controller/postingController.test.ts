import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runFilterChain } from '../../../src/api/filter/filterChain.ts'
import type { BoardResponse, PostingListResponse } from '../../../src/api/dto/postingDto.ts'
import type { Handler } from '../../../src/api/types.ts'
import type { SheetClient } from '../../../src/common/sheet/sheetClient.ts'
import { container } from '../../../src/config/container.ts'
import { filterConfig } from '../../../src/config/filterConfig.ts'
import { serverApi } from '../../../src/main.ts'
import {
    insertApplicant,
    insertEmployee,
    insertInvitation,
    insertPosting,
    registerFakes,
    takeLogs,
} from '../../support/fakes.ts'

/** 시트에만 있는 값. 응답과 로그에서 찾는다. */
const SALARY = '연봉-9999만원'
const MEMO = '메모-비공개내용'

const FORBIDDEN = { status: 403, data: { code: 'FORBIDDEN', message: '지원자를 볼 권한이 없습니다' } }

describe('postingController', () => {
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
        addApplicant('3', '보류', '', { applied_on: '2026-12-02', portfolio_link: 'javascript:alert(1)' })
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
        it('네 권한 모두 200이고 삭제된 공고가 없다. 초대받은 공고만 지원자를 볼 수 있고, 면접관은 그 공고만 본다', () => {
            const cases: [number, string[], [string, boolean][]][] = [
                [1, [], [['P-1', true], ['P-2', true]]],
                [2, ['P-1'], [['P-1', true], ['P-2', false]]],
                [3, ['P-1'], [['P-1', true]]],
                [3, [], []],
                [4, ['P-1'], [['P-1', false], ['P-2', false]]],
            ]
            for (const [roleId, invitedTo, expected] of cases) {
                const response = getPostings(login(roleId, invitedTo))

                expect(response.status).toBe(200)
                const { postings } = response.data as PostingListResponse
                expect(postings.map((posting) => [posting.posting_id, posting.can_view_applicants])).toEqual(expected)
            }
        })

        it('공고 값만 담고 지원자 정보와 면접관 이름은 없다. 웹 주소가 아닌 링크는 null이다', () => {
            const { data } = getPostings(login(1))

            expect(data).toEqual({
                postings: [
                    {
                        posting_id: 'P-1', title: '공고1', status: '진행', link: 'https://example.com/p1', can_view_applicants: true,
                        stage_counts: { DOCUMENT: 1, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, EVALUATION: 0, OFFER: 1, HIRED: 0 },
                        overdue_count: 1,
                    },
                    {
                        posting_id: 'P-2', title: '공고2', status: '', link: null, can_view_applicants: true,
                        stage_counts: { DOCUMENT: 0, INTERVIEW_REQUEST: 0, INTERVIEW_DONE: 0, EVALUATION: 1, OFFER: 0, HIRED: 0 },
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

            expect(data.posting).toEqual({ posting_id: 'P-1', title: '공고1', status: '진행', link: 'https://example.com/p1' })
            expect(data.interviewers).toEqual([])
            expect(data.excluded_count).toBe(1)
            expect(applicant(data, 1)).toEqual({
                applicant_id: 1,
                name: '지원자1',
                stage: 'DOCUMENT',
                interview_round: 1,
                applied_on: '2026-12-10',
                career_summary: '경력',
                portfolio_link: null,
                resume_link: 'https://example.com/resume',
                days_in_stage: 3,
                is_overdue: true,
                desired_salary: SALARY,
                memo: MEMO,
                email: '',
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
                expect(item).not.toHaveProperty('memo')
                expect(item).toHaveProperty('days_in_stage')
                expect(item).toHaveProperty('is_overdue')
            }
            expect(JSON.stringify(data)).not.toContain(MEMO)
        })

        it('초대받은 면접관의 응답에는 연봉·메모의 값도 필드도 없다', () => {
            const data = board(login(3, ['P-1']))

            expect(data.interviewers).toEqual(['사람3'])
            expect(applicant(data, 1).resume_link).toBe('https://example.com/resume')
            expect(data).not.toHaveProperty('excluded_count')
            for (const item of data.applicants) {
                expect(item).not.toHaveProperty('desired_salary')
                expect(item).not.toHaveProperty('memo')
            }
            const json = JSON.stringify(data)
            for (const secret of [SALARY, MEMO, 'desired_salary', 'memo', 'excluded_count']) {
                expect(json, secret).not.toContain(secret)
            }
        })

        it('면접관에게는 오퍼레터 단계의 며칠째·주황이 없고, 그 카드는 순서에서도 뒤에 둔다', () => {
            const data = board(login(3, ['P-1']))

            expect(applicant(data, 2)).not.toHaveProperty('days_in_stage')
            expect(applicant(data, 2)).not.toHaveProperty('is_overdue')
            expect(applicant(data, 1)).toMatchObject({ days_in_stage: 3, is_overdue: true })
            expect(applicant(data, 3)).toMatchObject({ days_in_stage: null, is_overdue: false })
            // 며칠째가 없는 카드끼리는 지원일 순
            expect(data.applicants.map((item) => item.applicant_id)).toEqual([1, 2, 3])
        })

        it.each([
            ['C레벨', 2],
            ['면접관', 3],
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

        it.each([
            ['일반', 4],
            ['모르는 권한', 99],
        ])('%s은 초대가 있어도, 공고가 없어도 403이다', (_name, roleId) => {
            // 권한 탭에 없는 번호는 계정을 만든 뒤 시트에서 바꾼다
            const token = login(4, ['P-1'])
            const { accountSheet } = container.cradle
            const { record } = accountSheet.read().rows.at(-1)!
            accountSheet.update('계정_id', { ...record, 권한_id: String(roleId) })

            expect(getBoard(token, 'P-1')).toEqual(FORBIDDEN)
            expect(getBoard(token, 'P-없음')).toEqual(FORBIDDEN)
        })

        it('거부하면 메일, 성명, 계정 번호 없이 WARN을 남긴다', () => {
            const token = login(4)
            const warn = vi.spyOn(container.cradle.logger, 'warn')

            getBoard(token, 'P-1')

            expect(warn.mock.calls).toEqual([['지원자 조회 거부']])
            warn.mockRestore()
        })

        it('posting_id가 없으면 400이다. 일반 권한이어도 403보다 먼저다', () => {
            for (const token of [login(1), login(4)]) {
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
            const tokens = [login(1), login(2, ['P-1']), login(3, ['P-1']), login(4)]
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
        const tokens = [login(1), login(2, ['P-1']), login(3, ['P-1']), login(4)]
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

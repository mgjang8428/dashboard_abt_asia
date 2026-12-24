import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardResponse, PostingListResponse } from '../../../src/api/dto/postingDto.ts'
import { container } from '../../../src/config/container.ts'
import { serverApi } from '../../../src/main.ts'
import { insertApplicant, insertEmployee, insertInvitation, insertPosting, registerFakes } from '../../support/fakes.ts'

/** 오늘(가짜 시계)은 2026-12-22. */
const daysAgo = (days: number) => `${new Date(Date.UTC(2026, 11, 22 - days)).toISOString().slice(0, 10)}T09:00:00+09:00`

const STAGES = ['DOCUMENT', 'INTERVIEW_REQUEST', 'INTERVIEW_DONE', 'EVALUATION', 'OFFER', 'HIRED']
const NO_APPLICANTS = Object.fromEntries(STAGES.map((stage) => [stage, 0]))

describe('GET /postings의 인원 수, 주황 개수, 순서', () => {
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

    it('면접관의 목록에는 초대받은 공고만 있고, 초대가 없으면 비어 있다. 다른 권한은 삭제되지 않은 공고를 모두 본다', () => {
        addPosting('P-1')
        addPosting('P-2', '마감')
        insertPosting(container.cradle, { posting_id: 'P-9', deleted_at: daysAgo(1) })

        expect(ids(login(3, ['P-2', 'P-9']))).toEqual(['P-2'])
        expect(list(login(3))).toEqual([])
        for (const roleId of [1, 2, 4]) {
            expect(ids(login(roleId))).toEqual(['P-1', 'P-2'])
        }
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
            expect(first.stage_counts).toEqual({ DOCUMENT: 2, INTERVIEW_REQUEST: 1, INTERVIEW_DONE: 1, EVALUATION: 1, OFFER: 1, HIRED: 1 })
            expect(first.overdue_count).toBe(applicants.filter((applicant) => applicant.is_overdue).length)
            expect(first.overdue_count).toBe(3)
            expect(second).toMatchObject({ posting_id: 'P-2', stage_counts: NO_APPLICANTS, overdue_count: 0 })
        }
    })

    it('볼 수 없는 공고에는 인원 수 필드가 없고, 어떤 권한에도 순서를 정하는 값은 없다', () => {
        addPosting('P-1')
        addPosting('P-2')
        addApplicant('P-1', '서류접수', 3)
        addApplicant('P-2', '서류접수', 3)
        const base = ['posting_id', 'title', 'status', 'link', 'can_view_applicants']

        for (const posting of list(login(4, ['P-1']))) {
            expect(Object.keys(posting)).toEqual(base)
        }
        const [invited, notInvited] = list(login(2, ['P-1']))
        expect(Object.keys(invited)).toEqual([...base, 'stage_counts', 'overdue_count'])
        expect(Object.keys(notInvited)).toEqual(base)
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
        addApplicant('ONE_SHORT', '평가', 30)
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
        const tokens = [login(2, ['P-3']), login(4, ['P-1'])]
        const before = tokens.map(list)

        changeStageChangedAt(hidden, 30)
        addApplicant('P-1', '서류접수', 30)
        addApplicant('P-2', '면접완료', 30)

        expect(tokens.map(list)).toEqual(before)
        expect(before.map((postings) => postings.map((posting) => posting.posting_id)))
            .toEqual([['P-3', 'P-2', 'P-1'], ['P-3', 'P-2', 'P-1']])
    })

    it('오퍼레터 지원자의 단계 변경 시각이 바뀌어도 면접관의 순서와 개수가 그대로다', () => {
        addPosting('P-1', '진행', 1)
        addPosting('P-2', '진행', 2)
        const offer = addApplicant('P-1', '오퍼레터', 0)
        addApplicant('P-1', '서류접수', 5)
        addApplicant('P-2', '서류접수', 5)
        const token = login(3, ['P-1', 'P-2'])
        const before = list(token)

        changeStageChangedAt(offer, 90)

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
        for (const token of [login(2), login(3), login(4, ['P-1'])]) {
            list(token)
        }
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

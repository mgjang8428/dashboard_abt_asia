import { describe, expect, it, vi } from 'vitest'
import { ForbiddenError } from '../../../../src/common/errors.ts'
import type { ApplicantStage } from '../../../../src/domain/applicant/entity/applicant.ts'
import { createAccount, createTestContainer, insertApplicant, insertInvitation, insertPosting, takeLogs } from '../../../support/fakes.ts'

/** 관리자와 공고 하나, 서류접수 지원자 한 명을 둔다. */
function setUp(values: Parameters<typeof insertApplicant>[1] = {}) {
    const { cradle } = createTestContainer()
    const { account_id } = createAccount(cradle, 'admin@example.com', 1)
    insertPosting(cradle, { posting_id: 'P-1', status: '진행' })
    insertApplicant(cradle, { applicant_id: '1', posting_id: 'P-1', stage: '서류접수', ...values })

    const applicant = () => cradle.applicantSheet.read().rows.at(-1)!.record
    const histories = () => cradle.stageHistorySheet.read().rows.map(({ record }) => record)
    const move = (stage: ApplicantStage) =>
        cradle.applicantService.move({ applicant_id: 1, updated_at: applicant().수정시각, stage, requester_id: account_id })

    /** 시트에 이력 한 행을 바로 넣는다. */
    const insertHistory = (id: string, round: string, at: string, values: Record<string, string> = {}) =>
        cradle.stageHistorySheet.append({
            이력_id: id, 지원자_id: '1', 단계: '면접완료', 면접_차수: round, 등록시각: at, 수정시각: at, 삭제시각: '', ...values,
        })

    return { cradle, applicant, histories, move, insertHistory }
}

describe('applicantService.findBoard', () => {
    // 메뉴 필터를 거치지 않고 service를 직접 불러, service도 막는지 확인한다
    it.each([4, 99])('모르는 권한 %i은 초대가 있어도, 공고가 없어도 ForbiddenError다', (roleId) => {
        const { cradle } = setUp()
        insertInvitation(cradle, 'P-1', 7)
        insertInvitation(cradle, 'P-없음', 7)
        const find = (posting_id: string) =>
            () => cradle.applicantService.findBoard({ posting_id, is_admin: false, role_id: roleId, employee_id: 7 })

        expect(find('P-1')).toThrow(ForbiddenError)
        expect(find('P-없음')).toThrow(ForbiddenError)
    })
})

describe('applicantService.move', () => {
    it('면접요청 → 면접완료 → 입사 프로세스는 차수를 비우고, 면접완료에서 면접요청이면 2차다. 입사 프로세스에 있는 동안 시트의 차수는 비어 있다', () => {
        const { applicant, histories, move } = setUp()

        move('INTERVIEW_REQUEST')
        move('INTERVIEW_DONE')
        expect(move('INTERVIEW_REQUEST').interview_round).toBe(2)
        move('INTERVIEW_DONE')
        move('ONBOARDING')

        expect(applicant().면접_차수).toBe('')
        move('INTERVIEW_DONE')
        expect(move('INTERVIEW_REQUEST').interview_round).toBe(3)
        expect(applicant().면접_차수).toBe('3')
        expect(histories().map((history) => [history.단계, history.면접_차수])).toEqual([
            ['면접요청', '1'], ['면접완료', '1'], ['면접요청', '2'], ['면접완료', '2'],
            ['입사프로세스', ''], ['면접완료', '2'], ['면접요청', '3'],
        ])
    })

    it('시트의 값이 평가이고 차수가 비어 있으면 차수가 있는 가장 최근 이력의 차수 + 1이고, 삭제된 이력과 다른 지원자의 이력은 뺀다', () => {
        const { move, insertHistory } = setUp({ stage: '평가' })
        insertHistory('1', '1', '2026-12-01T00:00:00+09:00')
        insertHistory('2', '3', '2026-12-10T00:00:00+09:00')
        insertHistory('3', '', '2026-12-11T00:00:00+09:00', { 단계: '평가' })
        insertHistory('4', '8', '2026-12-12T00:00:00+09:00', { 삭제시각: '2026-12-13T00:00:00+09:00' })
        insertHistory('5', '7', '2026-12-12T00:00:00+09:00', { 지원자_id: '2' })

        expect(move('INTERVIEW_REQUEST').interview_round).toBe(4)
    })

    it.each(['입사프로세스', '입사 프로세스', '오퍼레터', '입사확정'])(
        '시트의 값이 "%s"인 지원자를 ONBOARDING으로 옮기면 아무것도 바뀌지 않는다', (stage) => {
            const { applicant, histories, move } = setUp({ stage })
            const before = applicant()

            expect(move('ONBOARDING').stage).toBe('ONBOARDING')
            expect(applicant()).toEqual(before)
            expect(histories()).toEqual([])
        })

    it('옮긴 시각이 같은 이력은 번호가 큰 것이 최근이다', () => {
        const { move, insertHistory } = setUp({ stage: '보류' })
        insertHistory('2', '3', '2026-12-10T00:00:00+09:00')
        insertHistory('1', '1', '2026-12-10T00:00:00+09:00')

        expect(move('INTERVIEW_REQUEST').interview_round).toBe(3)
    })

    it('지원자를 고치지 못하면 방금 쓴 이력에 삭제시각만 적고, 다음 차수를 셀 때 쓰지 않는다', () => {
        const { cradle, applicant, histories, move } = setUp({ stage: '평가' })
        const before = applicant()
        const update = vi.spyOn(cradle.applicantSheet, 'updateRow').mockImplementation(() => { throw new Error('실패') })

        expect(() => move('INTERVIEW_REQUEST')).toThrow('실패')

        expect(applicant()).toEqual(before)
        const [history] = histories()
        expect(history).toMatchObject({ 단계: '면접요청', 면접_차수: '2', 삭제시각: history.등록시각 })
        update.mockRestore()
        expect(move('INTERVIEW_REQUEST').interview_round).toBe(2)
    })

    it('이력을 쓰지 못하면 지원자를 고치지 않는다', () => {
        const { cradle, applicant, move } = setUp()
        const before = applicant()
        vi.spyOn(cradle.stageHistorySheet, 'insert').mockImplementation(() => { throw new Error('실패') })

        expect(() => move('ONBOARDING')).toThrow('실패')
        expect(applicant()).toEqual(before)
    })

    it('이력을 되돌리는 것까지 실패하면 ERROR 로그에 지원자 번호만 남긴다', () => {
        const { cradle, move } = setUp({ name: '비밀이름' })
        for (const [sheet, method] of [[cradle.applicantSheet, 'updateRow'], [cradle.stageHistorySheet, 'update']] as const) {
            vi.spyOn(sheet, method).mockImplementation(() => { throw new Error('secret-sheet-id') })
        }
        vi.spyOn(console, 'error').mockImplementation(() => {})
        takeLogs(cradle)

        expect(() => move('ONBOARDING')).toThrow()

        expect(takeLogs(cradle)).toEqual([
            ['ERROR', '지원자 1번: 단계 이동에 실패했고 이력을 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요'],
        ])
        vi.restoreAllMocks()
    })
})

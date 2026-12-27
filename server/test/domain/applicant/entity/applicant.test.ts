import { describe, expect, it } from 'vitest'
import { Applicant, type ApplicantStage } from '../../../../src/domain/applicant/entity/applicant.ts'

function createApplicant(values: Partial<ConstructorParameters<typeof Applicant>[0]>): Applicant {
    return new Applicant({
        applicant_id: 1,
        name: '지원자',
        posting_id: 'P-1',
        applied_on: '',
        stage: 'DOCUMENT',
        stage_changed_at: '',
        interview_round: 1,
        email: '',
        career_summary: '',
        portfolio_link: '',
        resume_link: '',
        desired_salary: '',
        memo: '',
        memo_updated_at: '',
        created_at: '',
        updated_at: '',
        deleted_at: '',
        ...values,
    })
}

const at = (text: string) => new Date(text)

describe('Applicant', () => {
    describe('며칠째', () => {
        it('한국 날짜로 옮긴 날은 0, 다음 날은 1이다', () => {
            const applicant = createApplicant({ stage_changed_at: '2026-12-22T23:59:00+09:00' })

            expect(applicant.daysInStage(at('2026-12-22T23:59:59+09:00'))).toBe(0)
            expect(applicant.daysInStage(at('2026-12-23T00:00:00+09:00'))).toBe(1)
        })

        it.each([
            ['2026-12-22', 1],
            ['2026-12-22 09:00', 1],
            ['2026-12-22T15:00:00Z', 0],
        ])('"%s"로 적혀 있어도 한국 날짜로 센다', (stage_changed_at, expected) => {
            expect(createApplicant({ stage_changed_at }).daysInStage(at('2026-12-23T00:30:00+09:00'))).toBe(expected)
        })

        it.each(['', '어제', '2026-02-30', '2026-13-01', '2026. 12. 22'])('"%s"는 날짜가 아니라 null이고 늦지 않았다', (stage_changed_at) => {
            const applicant = createApplicant({ stage_changed_at })

            expect(applicant.daysInStage(at('2026-12-31T00:00:00+09:00'))).toBeNull()
            expect(applicant.isOverdue(at('2026-12-31T00:00:00+09:00'))).toBe(false)
        })

        it('미래 날짜면 0이다', () => {
            expect(createApplicant({ stage_changed_at: '2026-12-25' }).daysInStage(at('2026-12-22T10:00:00+09:00'))).toBe(0)
        })
    })

    describe('늦음', () => {
        const changedOn = '2026-11-01T12:00:00+09:00'
        const after = (days: number) => new Date(at(changedOn).getTime() + days * 24 * 60 * 60 * 1000)

        it.each<[ApplicantStage, number]>([
            ['DOCUMENT', 2],
            ['INTERVIEW_REQUEST', 3],
            ['INTERVIEW_DONE', 7],
        ])('%s는 %i일째까지 false, 다음 날부터 true다', (stage, limit) => {
            const applicant = createApplicant({ stage, stage_changed_at: changedOn })

            expect(applicant.isOverdue(after(limit))).toBe(false)
            expect(applicant.isOverdue(after(limit + 1))).toBe(true)
        })

        it.each<ApplicantStage>(['EVALUATION', 'OFFER', 'HIRED', 'ON_HOLD', 'REJECTED'])('%s는 30일째여도 false다', (stage) => {
            expect(createApplicant({ stage, stage_changed_at: changedOn }).isOverdue(after(30))).toBe(false)
        })
    })

    describe('옮기기', () => {
        const AT = '2026-12-22T10:00:00+09:00'

        it.each<[ApplicantStage | null, ApplicantStage, number | null, number | null, number | null]>([
            // 출발, 도착, 지금 차수, 이력의 차수, 옮긴 뒤 차수
            ['INTERVIEW_DONE', 'INTERVIEW_REQUEST', 1, null, 2],
            ['INTERVIEW_DONE', 'INTERVIEW_REQUEST', null, null, 2],
            ['EVALUATION', 'INTERVIEW_REQUEST', null, 2, 3],
            ['EVALUATION', 'INTERVIEW_REQUEST', null, null, 2],
            ['DOCUMENT', 'INTERVIEW_REQUEST', null, null, 1],
            ['ON_HOLD', 'INTERVIEW_REQUEST', null, 2, 2],
            [null, 'INTERVIEW_REQUEST', null, null, 1],
            ['INTERVIEW_REQUEST', 'INTERVIEW_DONE', 2, 1, 2],
            ['INTERVIEW_REQUEST', 'INTERVIEW_DONE', null, null, 1],
            ['EVALUATION', 'INTERVIEW_DONE', null, 3, 3],
            ['DOCUMENT', 'INTERVIEW_DONE', null, null, 1],
            ['INTERVIEW_DONE', 'EVALUATION', 2, 2, null],
            ['INTERVIEW_REQUEST', 'DOCUMENT', 2, 2, null],
            ['INTERVIEW_REQUEST', 'OFFER', 2, 2, null],
            ['INTERVIEW_REQUEST', 'HIRED', 2, 2, null],
            ['INTERVIEW_DONE', 'ON_HOLD', 2, 2, null],
            ['INTERVIEW_DONE', 'REJECTED', 2, 2, null],
        ])('%s → %s (지금 %s, 이력 %s)이면 차수는 %s다', (from, to, current, history, expected) => {
            const applicant = createApplicant({ stage: from, interview_round: current })

            expect(applicant.moveTo(to, history, AT)).toBe(true)
            expect(applicant).toMatchObject({ stage: to, interview_round: expected, stage_changed_at: AT, updated_at: AT })
        })

        it('같은 단계면 아무것도 바꾸지 않는다', () => {
            const applicant = createApplicant({ stage: 'INTERVIEW_REQUEST', interview_round: null })

            expect(applicant.moveTo('INTERVIEW_REQUEST', 2, AT)).toBe(false)
            expect(applicant).toMatchObject({ interview_round: null, stage_changed_at: '', updated_at: '' })
        })

        it('다른 값이 등록 규칙에 맞지 않아도 옮긴다', () => {
            const applicant = createApplicant({ name: '', applied_on: '어제', resume_link: 'javascript:alert(1)', desired_salary: '협의' })

            expect(applicant.moveTo('OFFER', null, AT)).toBe(true)
        })
    })

    it('웹 주소가 아닌 링크는 null이다', () => {
        const applicant = createApplicant({ portfolio_link: 'javascript:alert(1)', resume_link: 'https://example.com/r' })

        expect(applicant.portfolioWebLink()).toBeNull()
        expect(applicant.resumeWebLink()).toBe('https://example.com/r')
    })

    it('빈 링크는 읽을 수 없는 링크와 구분해 빈 문자열이다', () => {
        const applicant = createApplicant({ portfolio_link: '', resume_link: ' ' })

        expect(applicant.portfolioWebLink()).toBe('')
        expect(applicant.resumeWebLink()).toBe('')
    })
})

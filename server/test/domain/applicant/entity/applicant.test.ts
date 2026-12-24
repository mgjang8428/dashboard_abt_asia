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

    it('웹 주소가 아닌 링크는 null이다', () => {
        const applicant = createApplicant({ portfolio_link: 'javascript:alert(1)', resume_link: 'https://example.com/r' })

        expect(applicant.portfolioWebLink()).toBeNull()
        expect(applicant.resumeWebLink()).toBe('https://example.com/r')
    })
})

import { describe, expect, it } from 'vitest'
import { APPLICANT_COLUMNS, ApplicantMapper } from '../../../../../src/domain/applicant/repository/mapper/applicantMapper.ts'

const toRecord = (values: Partial<Record<keyof typeof APPLICANT_COLUMNS, string>>) =>
    Object.fromEntries(Object.entries(APPLICANT_COLUMNS).map(([field, column]) =>
        [column, values[field as keyof typeof APPLICANT_COLUMNS] ?? '']))

describe('ApplicantMapper', () => {
    const mapper = new ApplicantMapper()

    it.each([
        ['서류접수', 'DOCUMENT'],
        ['면접요청', 'INTERVIEW_REQUEST'],
        ['면접완료', 'INTERVIEW_DONE'],
        ['평가', 'EVALUATION'],
        ['오퍼레터', 'OFFER'],
        ['입사확정', 'HIRED'],
        ['보류', 'ON_HOLD'],
        ['불합격', 'REJECTED'],
    ])('%s는 %s이고, 자모가 나뉘어(NFD) 있어도 같다', (text, stage) => {
        for (const value of [text, text.normalize('NFD')]) {
            expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: value })).stage).toBe(stage)
        }
    })

    it('모르는 단계는 null이다', () => {
        expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: '서류' })).stage).toBeNull()
        expect(mapper.toEntity(toRecord({ applicant_id: '1' })).stage).toBeNull()
    })

    it.each([['', null], ['0', null], ['1.5', null], ['두번', null], ['2', 2]])('면접_차수 "%s"는 %s다', (text, round) => {
        expect(mapper.toEntity(toRecord({ applicant_id: '1', interview_round: text })).interview_round).toBe(round)
    })

    it('엔티티로 바꿨다가 되돌리면 같은 행이다', () => {
        const record = toRecord({ applicant_id: '3', name: '지원자', stage: '평가', interview_round: '2', desired_salary: '1000' })

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
    })

    it('빈 면접_차수는 되돌려 적어도 빈 칸이다', () => {
        const record = toRecord({ applicant_id: '3', stage: '서류접수' })

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
    })
})

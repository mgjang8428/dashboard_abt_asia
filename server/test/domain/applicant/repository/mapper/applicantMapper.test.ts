import { describe, expect, it } from 'vitest'
import { parseSheetTable } from '../../../../../src/common/sheet/sheetFormat.ts'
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
        ['입사프로세스', 'ONBOARDING'],
        ['불합격', 'REJECTED'],
        ['평가', 'INTERVIEW_DONE'],
        ['오퍼레터', 'ONBOARDING'],
        ['입사확정', 'ONBOARDING'],
    ])('%s는 %s이고, 자모가 나뉘어(NFD) 있어도 같다', (text, stage) => {
        for (const value of [text, text.normalize('NFD')]) {
            expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: value })).stage).toBe(stage)
        }
    })

    it.each([
        ['서류 접수', 'DOCUMENT'],
        [' 면접  요청 ', 'INTERVIEW_REQUEST'],
        ['면접 완료', 'INTERVIEW_DONE'],
        ['입사 프로세스', 'ONBOARDING'],
        ['입사 확정', 'ONBOARDING'],
    ])('"%s"는 공백을 무시해 %s이고, 자모가 나뉘어 있어도 같다', (text, stage) => {
        for (const value of [text, text.normalize('NFD')]) {
            expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: value })).stage).toBe(stage)
        }
    })

    it.each([
        ['REJECTED', '불합격'],
        ['DOCUMENT', '서류접수'],
        ['INTERVIEW_REQUEST', '면접요청'],
        ['INTERVIEW_DONE', '면접완료'],
        ['ONBOARDING', '입사프로세스'],
    ] as const)('%s는 %s로 쓴다', (stage, text) => {
        const applicant = mapper.toEntity(toRecord({ applicant_id: '1' }))
        applicant.stage = stage

        expect(mapper.toRecord(applicant)[APPLICANT_COLUMNS.stage]).toBe(text)
    })

    it('모르는 단계와 보류는 null이다', () => {
        expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: '보류' })).stage).toBeNull()
        expect(mapper.toEntity(toRecord({ applicant_id: '1', stage: '서류' })).stage).toBeNull()
        expect(mapper.toEntity(toRecord({ applicant_id: '1' })).stage).toBeNull()
    })

    it.each([['', null], ['0', null], ['1.5', null], ['두번', null], ['2', 2]])('면접_차수 "%s"는 %s다', (text, round) => {
        expect(mapper.toEntity(toRecord({ applicant_id: '1', interview_round: text })).interview_round).toBe(round)
    })

    it('번호 칸이 글자여도 숫자여도 같은 번호로 읽는다', () => {
        const columns = [APPLICANT_COLUMNS.applicant_id, APPLICANT_COLUMNS.source_applicant_id]
        const { rows } = parseSheetTable('지원자', [columns, [12, ''], ['13', 12], [14, '12'], ['15', ' 12 ']], columns)
        const applicants = rows.map(({ record }) => mapper.toEntity({ ...toRecord({}), ...record }))

        expect(applicants.map(({ applicant_id }) => applicant_id)).toEqual([12, 13, 14, 15])
        expect(applicants.map(({ source_applicant_id }) => source_applicant_id)).toEqual([null, 12, 12, 12])
    })

    it('엔티티로 바꿨다가 되돌리면 같은 행이다', () => {
        const record = toRecord({ applicant_id: '3', name: '지원자', stage: '면접완료', interview_round: '2', desired_salary: '1000' })

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
    })

    it.each([
        ['포토샵, 일본어,, 포토샵', ['포토샵', '일본어'], '포토샵, 일본어'],
        ['', [], ''],
        [' , ,', [], ''],
        ['Figma, figma ,피그마', ['Figma', '피그마'], 'Figma, 피그마'],
        [`일본어, ${'일본어'.normalize('NFD')}`, ['일본어'], '일본어'],
    ])('태그 "%s"를 스킬 목록으로 읽고 다시 쉼표로 적는다', (text, skills, written) => {
        const applicant = mapper.toEntity(toRecord({ applicant_id: '1', skills: text }))

        expect(applicant.skills).toEqual(skills)
        expect(mapper.toRecord(applicant)[APPLICANT_COLUMNS.skills]).toBe(written)
    })

    it.each([['12', 12], ['', null], ['abc', null], ['0', null], ['-1', null], ['1.5', null]])(
        '원래_지원자_id "%s"는 %s다', (text, id) => {
            expect(mapper.toEntity(toRecord({ applicant_id: '1', source_applicant_id: text })).source_applicant_id).toBe(id)
        })

    it('빈 면접_차수는 되돌려 적어도 빈 칸이다', () => {
        const record = toRecord({ applicant_id: '3', stage: '서류접수' })

        expect(mapper.toRecord(mapper.toEntity(record))).toEqual(record)
    })
})

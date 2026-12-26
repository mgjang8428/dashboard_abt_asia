import { describe, expect, it } from 'vitest'
import {
    RAW_EMPLOYEE_HEADERS,
    RAW_RETIRED_EMPLOYEE_HEADERS,
    RawEmployeeMapper,
} from '../../../../../src/domain/sync/repository/mapper/rawEmployeeMapper.ts'

describe('rawEmployeeMapper', () => {
    const mapper = new RawEmployeeMapper()

    it('명부의 11개 열을 맞는 값으로 읽는다', () => {
        const record = {
            사번: '001', 법인명: '법인', 성명: '이름', 영어닉네임: '닉', 팀: '팀값', 파트: '파트값', 직책: '직책값', 직무: '직무값',
            구분: '구분값', 그룹입사일: '2020-01-02', 메일: 'a@example.com',
        }

        expect({ ...mapper.toEntity({ rowNumber: 5, record }) }).toEqual({
            row_number: 5, employee_no: '001', corporation: '법인', name: '이름', english_nickname: '닉', team: '팀값', part: '파트값',
            position: '직책값', job: '직무값', category: '구분값', joined_on: '2020-01-02', email: 'a@example.com',
        })
        expect([...RAW_EMPLOYEE_HEADERS].sort()).toEqual(Object.keys(record).sort())
    })

    it('퇴사자명부는 사번만 읽는다', () => {
        expect({ ...mapper.toRetiredEntity({ rowNumber: 3, record: { 사번: '002' } }) }).toEqual({ row_number: 3, employee_no: '002' })
        expect(RAW_RETIRED_EMPLOYEE_HEADERS).toEqual(['사번'])
    })
})

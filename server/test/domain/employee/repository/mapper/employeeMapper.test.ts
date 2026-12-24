import { describe, expect, it } from 'vitest'
import { EMPLOYEE_HEADERS, EmployeeMapper } from '../../../../../src/domain/employee/repository/mapper/employeeMapper.ts'

describe('employeeMapper', () => {
    const mapper = new EmployeeMapper()
    // 열이 뒤바뀌면 알 수 있게 모든 값을 다르게 둔다
    const record = {
        직원_id: '1', 사번: '05001', 성명: '홍길동', 법인명: '법인', 팀: '팀 값', 파트: '파트 값', 입사일: '2005-03-02',
        등록시각: '2026-12-22T10:00:00+09:00', 수정시각: '2026-12-22T10:01:00+09:00', 삭제시각: '2026-12-22T10:02:00+09:00',
    }

    it('시트의 각 열을 맞는 값으로 읽고, 되돌리면 같다', () => {
        const employee = mapper.toEntity(record)

        expect({ ...employee }).toEqual({
            employee_id: 1, employee_no: '05001', name: '홍길동', corporation: '법인', team: '팀 값', part: '파트 값',
            joined_on: '2005-03-02', created_at: '2026-12-22T10:00:00+09:00', updated_at: '2026-12-22T10:01:00+09:00',
            deleted_at: '2026-12-22T10:02:00+09:00',
        })
        expect(mapper.toRecord(employee)).toEqual(record)
    })

    it('헤더는 직원 탭의 열과 같다', () => {
        expect(EMPLOYEE_HEADERS).toEqual(Object.keys(record))
    })
})

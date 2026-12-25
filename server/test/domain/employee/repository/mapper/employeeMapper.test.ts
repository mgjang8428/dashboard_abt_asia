import { describe, expect, it } from 'vitest'
import { parseSheetTable } from '../../../../../src/common/sheet/sheetFormat.ts'
import { EMPLOYEE_HEADERS, EmployeeMapper } from '../../../../../src/domain/employee/repository/mapper/employeeMapper.ts'

describe('employeeMapper', () => {
    const mapper = new EmployeeMapper()
    // 열이 뒤바뀌면 알 수 있게 모든 값을 다르게 둔다
    const record = {
        직원_id: '1', 사번: '05001', 성명: '홍길동', 법인명: '법인', 팀: '팀 값', 파트: '파트 값', 입사일: '2005-03-02',
        영어닉네임: 'Fred', 직책: '직책 값', 직무: '직무 값', 구분: '구분 값', 동기화_경고: '경고 값',
        등록시각: '2026-12-22T10:00:00+09:00', 수정시각: '2026-12-22T10:01:00+09:00', 삭제시각: '2026-12-22T10:02:00+09:00',
    }

    it('시트의 각 열을 맞는 값으로 읽고, 되돌리면 같다', () => {
        const employee = mapper.toEntity(record)

        expect({ ...employee }).toEqual({
            employee_id: 1, employee_no: '05001', name: '홍길동', corporation: '법인', team: '팀 값', part: '파트 값',
            joined_on: '2005-03-02', english_nickname: 'Fred', position: '직책 값', job: '직무 값', category: '구분 값', sync_warning: '경고 값',
            created_at: '2026-12-22T10:00:00+09:00', updated_at: '2026-12-22T10:01:00+09:00',
            deleted_at: '2026-12-22T10:02:00+09:00',
        })
        expect(mapper.toRecord(employee)).toEqual(record)
    })

    it('헤더는 직원 탭의 열과 같다', () => {
        expect(EMPLOYEE_HEADERS).toEqual(Object.keys(record))
    })

    it('탭의 열 순서가 달라도 헤더 이름으로 읽는다', () => {
        const headers = Object.keys(record).reverse()
        const values = headers.map((header) => record[header as keyof typeof record])

        const [row] = parseSheetTable('직원', [headers, values], EMPLOYEE_HEADERS).rows

        expect(mapper.toEntity(row.record)).toEqual(mapper.toEntity(record))
    })

    it.each(['영어닉네임', '직책', '직무', '구분', '동기화_경고'])('%s 열이 없으면 헤더 에러가 난다', (missing) => {
        const headers = Object.keys(record).filter((header) => header !== missing)

        expect(() => parseSheetTable('직원', [headers], EMPLOYEE_HEADERS)).toThrow(`'직원' 탭에 헤더가 없습니다: ${missing}`)
    })
})

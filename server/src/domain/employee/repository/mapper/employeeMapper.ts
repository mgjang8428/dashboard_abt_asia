import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Employee } from '../../entity/employee.ts'

/** 엔티티의 값 이름 → `직원` 탭의 열 이름. */
export const EMPLOYEE_COLUMNS = {
    employee_id: '직원_id',
    employee_no: '사번',
    name: '성명',
    corporation: '법인명',
    team: '팀',
    part: '파트',
    joined_on: '입사일',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<Employee>, string>

export const EMPLOYEE_HEADERS = Object.values(EMPLOYEE_COLUMNS)

export class EmployeeMapper {
    /** 시트 행을 직원으로 바꾼다. */
    toEntity(record: SheetRecord): Employee {
        return new Employee({
            employee_id: toNum(record[EMPLOYEE_COLUMNS.employee_id], EMPLOYEE_COLUMNS.employee_id),
            employee_no: record[EMPLOYEE_COLUMNS.employee_no],
            name: record[EMPLOYEE_COLUMNS.name],
            corporation: record[EMPLOYEE_COLUMNS.corporation],
            team: record[EMPLOYEE_COLUMNS.team],
            part: record[EMPLOYEE_COLUMNS.part],
            joined_on: record[EMPLOYEE_COLUMNS.joined_on],
            created_at: record[EMPLOYEE_COLUMNS.created_at],
            updated_at: record[EMPLOYEE_COLUMNS.updated_at],
            deleted_at: record[EMPLOYEE_COLUMNS.deleted_at],
        })
    }

    /** 직원을 시트 행으로 바꾼다. 새 직원은 번호를 비워 둔다. */
    toRecord(employee: Employee): SheetRecord {
        return {
            [EMPLOYEE_COLUMNS.employee_id]: employee.employee_id === null ? '' : String(employee.employee_id),
            [EMPLOYEE_COLUMNS.employee_no]: employee.employee_no,
            [EMPLOYEE_COLUMNS.name]: employee.name,
            [EMPLOYEE_COLUMNS.corporation]: employee.corporation,
            [EMPLOYEE_COLUMNS.team]: employee.team,
            [EMPLOYEE_COLUMNS.part]: employee.part,
            [EMPLOYEE_COLUMNS.joined_on]: employee.joined_on,
            [EMPLOYEE_COLUMNS.created_at]: employee.created_at,
            [EMPLOYEE_COLUMNS.updated_at]: employee.updated_at,
            [EMPLOYEE_COLUMNS.deleted_at]: employee.deleted_at,
        }
    }
}

import type { Fields } from '../../../../common/fields.ts'
import type { SheetRow } from '../../../../common/sheet/sheetFormat.ts'
import { RawEmployee, RawRetiredEmployee } from '../../entity/rawEmployee.ts'

/** 엔티티의 값 이름 → RAW 인사 명부의 열 이름. 여기에 적은 열만 읽는다. */
export const RAW_EMPLOYEE_COLUMNS = {
    employee_no: '사번',
    corporation: '법인명',
    name: '성명',
    english_nickname: '영어닉네임',
    team: '팀',
    part: '파트',
    position: '직책',
    job: '직무',
    category: '구분',
    joined_on: '그룹입사일',
    email: '메일',
} as const satisfies Record<Exclude<keyof Fields<RawEmployee>, 'row_number'>, string>

export const RAW_EMPLOYEE_HEADERS = Object.values(RAW_EMPLOYEE_COLUMNS)

/** RAW 퇴사자명부에서 읽는 열. */
export const RAW_RETIRED_EMPLOYEE_HEADERS = [RAW_EMPLOYEE_COLUMNS.employee_no] as const

/** RAW는 쓰지 않으므로 toRecord가 없다. */
export class RawEmployeeMapper {
    /** 인사 명부의 행을 바꾼다. */
    toEntity({ rowNumber, record }: SheetRow): RawEmployee {
        return new RawEmployee({
            row_number: rowNumber,
            employee_no: record[RAW_EMPLOYEE_COLUMNS.employee_no],
            corporation: record[RAW_EMPLOYEE_COLUMNS.corporation],
            name: record[RAW_EMPLOYEE_COLUMNS.name],
            english_nickname: record[RAW_EMPLOYEE_COLUMNS.english_nickname],
            team: record[RAW_EMPLOYEE_COLUMNS.team],
            part: record[RAW_EMPLOYEE_COLUMNS.part],
            position: record[RAW_EMPLOYEE_COLUMNS.position],
            job: record[RAW_EMPLOYEE_COLUMNS.job],
            category: record[RAW_EMPLOYEE_COLUMNS.category],
            joined_on: record[RAW_EMPLOYEE_COLUMNS.joined_on],
            email: record[RAW_EMPLOYEE_COLUMNS.email],
        })
    }

    /** 퇴사자명부의 행을 바꾼다. */
    toRetiredEntity({ rowNumber, record }: SheetRow): RawRetiredEmployee {
        return new RawRetiredEmployee({ row_number: rowNumber, employee_no: record[RAW_EMPLOYEE_COLUMNS.employee_no] })
    }
}

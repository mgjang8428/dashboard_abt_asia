import type { AccountResult } from '../../domain/account/dto/accountDto.ts'
import type { EmployeeResult } from '../../domain/employee/dto/employeeDto.ts'

export interface MeResponse {
    email: string
    is_admin: boolean
    /** 직원 정보가 삭제됐으면 null. */
    employee: {
        name: string
        corporation: string
        team: string
        part: string
    } | null
}

/** 화면에 필요한 값만 담는다. 번호, sub, 사번은 보내지 않는다. */
export function toMeResponse(account: AccountResult, employee: EmployeeResult | null): MeResponse {
    return {
        email: account.email,
        is_admin: account.is_admin,
        employee: employee && {
            name: employee.name,
            corporation: employee.corporation,
            team: employee.team,
            part: employee.part,
        },
    }
}

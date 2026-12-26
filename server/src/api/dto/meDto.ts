import type { AccountResult } from '../../domain/account/dto/accountDto.ts'
import type { EmployeeResult } from '../../domain/employee/dto/employeeDto.ts'
import type { RoleResult } from '../../domain/role/dto/roleDto.ts'
import type { Menu } from '../../domain/setting/entity/menuAccess.ts'

export interface MeResponse {
    email: string
    is_admin: boolean
    /** 권한의 이름. 권한 탭에 없으면 null. */
    role_name: string | null
    /** 직원 정보가 삭제됐으면 null. */
    employee: {
        name: string
        corporation: string
        team: string
        part: string
    } | null
    /** 볼 수 있는 메뉴. 화면에 보여줄 때만 쓴다. */
    menus: Menu[]
}

/** 화면에 필요한 값만 담는다. 번호, sub, 사번은 보내지 않는다. */
export function toMeResponse(account: AccountResult, employee: EmployeeResult | null, role: RoleResult | null, menus: Menu[]): MeResponse {
    return {
        email: account.email,
        is_admin: account.is_admin,
        role_name: role?.name ?? null,
        employee: employee && {
            name: employee.name,
            corporation: employee.corporation,
            team: employee.team,
            part: employee.part,
        },
        menus,
    }
}

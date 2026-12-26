import { container } from '../../config/container.ts'
import { toMeResponse } from '../dto/meDto.ts'
import type { Handler } from '../types.ts'

/** 로그인한 사람의 메일, 권한, 직원 정보, 볼 수 있는 메뉴를 돌려준다. */
export const get: Handler = (_request, context) => {
    // secure API라서 인증 필터가 계정을 담아 둔다
    const account = context.account!
    const { employeeService, menuAccessService, roleService } = container.cradle
    const employee = employeeService.findById(account.employee_id)
    const role = roleService.findById(account.role_id)
    return { status: 200, data: toMeResponse(account, employee, role, menuAccessService.findViewableMenus(account)) }
}

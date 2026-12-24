import { container } from '../../../config/container.ts'
import {
    parseChangeRoleRequest,
    parseChangeStatusRequest,
    toUserListResponse,
    toUserResponse,
} from '../../dto/admin/userDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 직원과 임의 사용자, 고를 수 있는 권한을 모두 돌려준다. */
export const getAll: Handler = (_request, context) => {
    const { accountService, roleService } = container.cradle
    const data = toUserListResponse(accountService.findAllUsers(), roleService.findAll(), context.account!.account_id)
    return { status: 200, data }
}

/** 활성으로 바꾸거나 차단한다. */
export const changeStatus: Handler = (request, context) => {
    const requesterId = context.account!.account_id
    const command = { ...parseChangeStatusRequest(request), requester_id: requesterId }
    return { status: 200, data: toUserResponse(container.cradle.accountService.changeStatus(command), requesterId) }
}

/** 권한을 바꾼다. */
export const changeRole: Handler = (request, context) => {
    const requesterId = context.account!.account_id
    const command = { ...parseChangeRoleRequest(request), requester_id: requesterId }
    return { status: 200, data: toUserResponse(container.cradle.accountService.changeRole(command), requesterId) }
}

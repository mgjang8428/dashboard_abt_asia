import { container } from '../../../config/container.ts'
import {
    parseChangeRoleRequest,
    parseChangeStatusRequest,
    parseCreateUserRequest,
    parseDeleteUserRequest,
    parseUpdateUserRequest,
    toDeletedUserListResponse,
    toUserListResponse,
    toUserResponse,
} from '../../dto/admin/userDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 임의 사용자를 등록한다. */
export const create: Handler = (request, context) => {
    const requesterId = context.account!.account_id
    const command = { ...parseCreateUserRequest(request), requester_id: requesterId }
    return { status: 200, data: toUserResponse(container.cradle.accountService.createCustomUser(command), requesterId) }
}

/** 직원과 임의 사용자, 고를 수 있는 권한을 모두 돌려준다. */
export const getAll: Handler = (_request, context) => {
    const { accountService, roleService } = container.cradle
    const data = toUserListResponse(accountService.findAllUsers(), roleService.findAll(), context.account!.account_id)
    return { status: 200, data }
}

/** 삭제된 직원 목록을 돌려준다. */
export const getDeleted: Handler = () => {
    return { status: 200, data: toDeletedUserListResponse(container.cradle.employeeService.findDeleted()) }
}

/** 임의 사용자의 정보를 바꾼다. */
export const update: Handler = (request, context) => {
    const requesterId = context.account!.account_id
    const command = { ...parseUpdateUserRequest(request), requester_id: requesterId }
    return { status: 200, data: toUserResponse(container.cradle.accountService.updateCustomUser(command), requesterId) }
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

/** 임의 사용자를 삭제한다(소프트 삭제). */
export const remove: Handler = (request, context) => {
    container.cradle.accountService.softDeleteCustomUser({
        account_id: parseDeleteUserRequest(request),
        requester_id: context.account!.account_id,
    })
    return { status: 200, data: null }
}

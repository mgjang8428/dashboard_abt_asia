import { container } from '../../../config/container.ts'
import {
    parseCreateWidgetRequest,
    parseDeleteWidgetRequest,
    parseUpdateWidgetRequest,
} from '../../dto/admin/widgetDto.ts'
import { toWidgetResponse } from '../../dto/dashboardDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 대시보드에 칸을 추가한다. */
export const create: Handler = (request, context) => {
    const command = { ...parseCreateWidgetRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toWidgetResponse(container.cradle.widgetService.create(command)) }
}

/** 칸의 제목과 지표를 고친다. */
export const update: Handler = (request, context) => {
    const command = { ...parseUpdateWidgetRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toWidgetResponse(container.cradle.widgetService.update(command)) }
}

/** 칸을 삭제한다. */
export const remove: Handler = (request, context) => {
    const command = { ...parseDeleteWidgetRequest(request), requester_id: context.account!.account_id }
    container.cradle.widgetService.delete(command)
    return { status: 200, data: null }
}

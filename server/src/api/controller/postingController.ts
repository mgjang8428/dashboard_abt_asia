import { container } from '../../config/container.ts'
import { parseBoardRequest, toBoardResponse, toPostingListResponse } from '../dto/postingDto.ts'
import type { Handler, RequestContext } from '../types.ts'

/** 공고 목록을 돌려준다. 로그인한 사람은 모두 볼 수 있다. */
export const getAll: Handler = (_request, context) => {
    const data = toPostingListResponse(container.cradle.postingService.findAll(toViewer(context)))
    return { status: 200, data }
}

/** 공고 하나의 지원자 보드를 돌려준다. */
export const getBoard: Handler = (request, context) => {
    const query = { ...parseBoardRequest(request), ...toViewer(context) }
    return { status: 200, data: toBoardResponse(container.cradle.applicantService.findBoard(query)) }
}

/** 볼 수 있는 범위를 정하는 값. client가 보낸 값이 아니라 인증 필터가 확인한 계정에서 꺼낸다. */
function toViewer(context: RequestContext) {
    const { is_admin, role_id, employee_id } = context.account!
    return { is_admin, role_id, employee_id }
}

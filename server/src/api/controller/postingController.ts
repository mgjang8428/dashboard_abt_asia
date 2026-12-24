import { container } from '../../config/container.ts'
import { parseBoardRequest, parsePostingBodyRequest, toBoardResponse, toPostingListResponse } from '../dto/postingDto.ts'
import type { Handler, RequestContext } from '../types.ts'

/** 공고 목록을 돌려준다. 로그인한 사람은 모두 부를 수 있고, 나오는 공고와 값은 권한과 초대에 따라 다르다. */
export const getAll: Handler = (_request, context) => {
    const data = toPostingListResponse(container.cradle.applicantService.findPostings(toViewer(context)))
    return { status: 200, data }
}

/** 공고 하나의 지원자 보드를 돌려준다. */
export const getBoard: Handler = (request, context) => {
    const query = { ...parseBoardRequest(request), ...toViewer(context) }
    return { status: 200, data: toBoardResponse(container.cradle.applicantService.findBoard(query)) }
}

/** 공고 하나의 본문을 돌려준다. 적힌 것이 없으면 빈 문자열이다. */
export const getBody: Handler = (request, context) => {
    const query = { posting_id: parsePostingBodyRequest(request), ...toViewer(context) }
    return { status: 200, data: { body_html: container.cradle.postingService.findBody(query) } }
}

/** 볼 수 있는 범위를 정하는 값. client가 보낸 값이 아니라 인증 필터가 확인한 계정에서 꺼낸다. */
function toViewer(context: RequestContext) {
    const { is_admin, role_id, employee_id } = context.account!
    return { is_admin, role_id, employee_id }
}

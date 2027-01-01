import { container } from '../../../config/container.ts'
import { parseUpdatePostingBodyRequest } from '../../dto/admin/postingDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 공고의 본문을 고치고 저장된 값을 돌려준다. */
export const updateBody: Handler = (request, context) => {
    const command = { ...parseUpdatePostingBodyRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: { body_html: container.cradle.postingService.updateBody(command) } }
}

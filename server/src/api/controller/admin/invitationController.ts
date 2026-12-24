import { container } from '../../../config/container.ts'
import {
    parseCreateInvitationRequest,
    parseDeleteInvitationRequest,
    toCandidatesResponse,
    toInterviewersResponse,
} from '../../dto/admin/invitationDto.ts'
import { parsePostingIdRequest } from '../../dto/postingDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 공고에 면접관을 초대한다. */
export const create: Handler = (request, context) => {
    const command = { ...parseCreateInvitationRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toInterviewersResponse(container.cradle.interviewerService.create(command)) }
}

/** 공고에 초대할 수 있는 사람을 돌려준다. */
export const getCandidates: Handler = (request) => {
    const result = container.cradle.interviewerService.findCandidates(parsePostingIdRequest(request))
    return { status: 200, data: toCandidatesResponse(result) }
}

/** 초대를 취소한다(소프트 삭제). */
export const remove: Handler = (request, context) => {
    const command = { invitation_id: parseDeleteInvitationRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toInterviewersResponse(container.cradle.interviewerService.softDelete(command)) }
}

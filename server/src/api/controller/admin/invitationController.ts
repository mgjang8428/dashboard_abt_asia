import { container } from '../../../config/container.ts'
import {
    parseCreateInvitationRequest,
    parseDeleteInvitationRequest,
    toCandidatesResponse,
    toCreateInvitationResponse,
    toInterviewersResponse,
} from '../../dto/admin/invitationDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 메일로 면접관을 초대한다. 확인이 필요하면 쓰지 않고 안내를 돌려준다. */
export const create: Handler = (request, context) => {
    const command = { ...parseCreateInvitationRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toCreateInvitationResponse(container.cradle.interviewerService.create(command)) }
}

/** 초대할 때 추천할 사람의 이름과 메일을 준다. */
export const findCandidates: Handler = () => (
    { status: 200, data: toCandidatesResponse(container.cradle.interviewerService.findCandidates()) }
)

/** 초대를 취소한다(소프트 삭제). */
export const remove: Handler = (request, context) => {
    const command = { invitation_id: parseDeleteInvitationRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toInterviewersResponse(container.cradle.interviewerService.softDelete(command)) }
}

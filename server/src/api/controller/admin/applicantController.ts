import { container } from '../../../config/container.ts'
import {
    parseCreateApplicantRequest,
    parseDeleteApplicantRequest,
    parseExtractResumeRequest,
    parseMoveApplicantRequest,
    parseRecommendApplicantRequest,
    parseUpdateApplicantMemoRequest,
    parseUpdateApplicantRequest,
    toResumeExtractResponse,
} from '../../dto/admin/applicantDto.ts'
import { toApplicantResponse } from '../../dto/postingDto.ts'
import type { Handler } from '../../types.ts'

// 관리자 API라서 필터가 로그인한 관리자의 계정을 context.account에 담아 둔다

/** 공고에 지원자를 등록한다. */
export const create: Handler = (request, context) => {
    const command = { ...parseCreateApplicantRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toApplicantResponse(container.cradle.applicantService.create(command)) }
}

/** 지난 불합격자를 공고에 추가한다. */
export const recommend: Handler = (request, context) => {
    const command = { ...parseRecommendApplicantRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toApplicantResponse(container.cradle.applicantService.recommend(command)) }
}

/** 지원자의 정보를 고친다. */
export const update: Handler = (request, context) => {
    const command = { ...parseUpdateApplicantRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toApplicantResponse(container.cradle.applicantService.update(command)) }
}

/** 지원자의 메모를 고친다. */
export const updateMemo: Handler = (request, context) => {
    const command = { ...parseUpdateApplicantMemoRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toApplicantResponse(container.cradle.applicantService.updateMemo(command)) }
}

/** 지원자를 삭제한다. */
export const remove: Handler = (request, context) => {
    const command = { ...parseDeleteApplicantRequest(request), requester_id: context.account!.account_id }
    container.cradle.applicantService.delete(command)
    return { status: 200, data: null }
}

/** 지원자를 다른 단계로 옮긴다. */
export const move: Handler = (request, context) => {
    const command = { ...parseMoveApplicantRequest(request), requester_id: context.account!.account_id }
    return { status: 200, data: toApplicantResponse(container.cradle.applicantService.move(command)) }
}

/** 이력서 PDF에서 값을 읽는다. 저장하지 않는다. */
export const extract: Handler = (request) => {
    const command = parseExtractResumeRequest(request)
    return { status: 200, data: toResumeExtractResponse(container.cradle.resumeExtractService.extract(command)) }
}

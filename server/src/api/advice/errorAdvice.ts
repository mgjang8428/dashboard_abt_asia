import { DomainError, ForbiddenError, NotFoundError, UnauthenticatedError } from '../../common/errors.ts'
import type { ApiResponse } from '../types.ts'

const STATUS = {
    INVALID: 400,
    UNAUTHENTICATED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INTERNAL: 500,
} as const

/**
 * 필터와 controller에서 난 에러를 응답으로 바꾼다. 에러 응답은 여기서만 만든다.
 * 예상하지 못한 에러의 내용은 실행 기록에만 남기고 client에 보내지 않는다.
 */
export function handleError(error: unknown): ApiResponse {
    if (error instanceof DomainError) {
        return errorResponse('INVALID', error.message)
    }
    if (error instanceof UnauthenticatedError) {
        return errorResponse('UNAUTHENTICATED', error.message)
    }
    if (error instanceof ForbiddenError) {
        return errorResponse('FORBIDDEN', error.message)
    }
    if (error instanceof NotFoundError) {
        return errorResponse('NOT_FOUND', error.message)
    }
    console.error(error instanceof Error ? (error.stack ?? String(error)) : String(error))
    return errorResponse('INTERNAL', '서버 오류가 발생했습니다')
}

function errorResponse(code: keyof typeof STATUS, message: string): ApiResponse {
    return { status: STATUS[code], data: { code, message } }
}

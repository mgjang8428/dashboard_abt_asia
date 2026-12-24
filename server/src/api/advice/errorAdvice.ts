import { ConfigError, DomainError, ForbiddenError, NotFoundError, UnauthenticatedError } from '../../common/errors.ts'
import { InvalidCellError } from '../../common/sheet/sheetFormat.ts'
import { container } from '../../config/container.ts'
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
 * 예상하지 못한 에러는 ERROR 로그로 남기고, 내용은 client에 보내지 않는다.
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
    const detail = error instanceof Error ? (error.stack ?? String(error)) : String(error)
    container.cradle.logger.error(toLogMessage(error), detail)
    return errorResponse('INTERNAL', '서버 오류가 발생했습니다')
}

/**
 * 시트의 로그에 남길 내용. Google이나 JavaScript가 만든 에러 메시지에는 셀 값, 토큰, 시트 ID가 섞일 수 있어,
 * 값이 없다고 아는 에러만 내용을 적는다. 전체 내용은 GAS 실행 기록에 있다.
 */
function toLogMessage(error: unknown): string {
    if (error instanceof ConfigError) {
        return error.message
    }
    if (error instanceof InvalidCellError) {
        return `${error.column} 값이 숫자가 아닙니다`
    }
    const name = error instanceof Error ? error.name : typeof error
    return `예상하지 못한 오류(${name}). 자세한 내용은 GAS 실행 기록에 있습니다`
}

function errorResponse(code: keyof typeof STATUS, message: string): ApiResponse {
    return { status: STATUS[code], data: { code, message } }
}

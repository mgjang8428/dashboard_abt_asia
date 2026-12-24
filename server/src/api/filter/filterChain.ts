import { handleError } from '../advice/errorAdvice.ts'
import { NotFoundError } from '../../common/errors.ts'
import type { ApiRequest, ApiResponse, Filter, RequestContext, Routes } from '../types.ts'

export interface FilterConfig {
    /** 모든 API에 적용하는 필터. 앞에 있는 것부터 실행한다. */
    commonFilters: Filter[]
    /** 로그인이 필요한 API에만 적용하는 필터. */
    secureFilters: Filter[]
    /** 로그인 없이 쓸 수 있는 API. 여기에 없는 API에는 모두 secureFilters를 적용한다. */
    anonymousRoutes: string[]
    routes: Routes
    /** 에러 처리까지 끝나 응답이 정해진 뒤 한 번 실행한다. */
    onFinish?: (request: ApiRequest) => void
}

/** 공통 필터 → 라우트 찾기 → secure 필터(로그인이 필요한 API만) → controller 순서로 실행한다. */
export function runFilterChain(request: ApiRequest, config: FilterConfig): ApiResponse {
    const response = respond(request, config)
    config.onFinish?.(request)
    return response
}

/** 필터와 controller를 실행하고, 에러가 나면 에러 응답으로 바꾼다. */
function respond(request: ApiRequest, config: FilterConfig): ApiResponse {
    const context: RequestContext = { account: null }
    // 공통 필터가 최종 응답을 받도록, 라우트 찾기부터 controller까지의 에러는 안쪽에서 바꾼다
    const last = () => toResponse(() => dispatch(request, context, config))
    // 바깥에서는 공통 필터에서 난 에러를 바꾼다
    return toResponse(() => runFilters(config.commonFilters, request, context, last))
}

function toResponse(task: () => ApiResponse): ApiResponse {
    try {
        return task()
    } catch (error) {
        return handleError(error)
    }
}

/** 라우트를 찾아 실행한다. */
function dispatch(request: ApiRequest, context: RequestContext, config: FilterConfig): ApiResponse {
    const route = `${request.method} ${request.url}`
    const handler = config.routes[route]
    if (!handler) {
        throw new NotFoundError(`없는 API입니다: ${route}`)
    }

    const filters = config.anonymousRoutes.includes(route) ? [] : config.secureFilters
    return runFilters(filters, request, context, () => handler(request, context))
}

/** 필터를 차례로 실행하고 마지막에 last를 실행한다. 응답은 역순으로 필터를 거쳐 돌아온다. */
function runFilters(
    filters: Filter[],
    request: ApiRequest,
    context: RequestContext,
    last: () => ApiResponse,
): ApiResponse {
    const run = (index: number): ApiResponse =>
        index < filters.length ? filters[index](request, context, () => run(index + 1)) : last()
    return run(0)
}

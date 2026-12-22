import type { AccountResult } from '../domain/account/dto/accountDto.ts'

export interface ApiRequest {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE'
    url: string
    params?: Record<string, string>
    data?: unknown
    /** 로그인하고 받은 AccessToken. */
    token?: string
}

export interface ApiResponse {
    status: number
    data: unknown
}

/** 요청 하나를 처리하는 동안만 쓰는 값. 필터가 만든 값을 controller에 넘긴다. */
export interface RequestContext {
    /** 인증 필터가 확인한 계정. anonymous API에서는 null이다. */
    account: AccountResult | null
}

export type Handler = (request: ApiRequest, context: RequestContext) => ApiResponse
export type Routes = Record<string, Handler | undefined>

/** next()를 부르면 다음 필터나 controller로 넘어간다. 막으려면 부르지 않고 응답을 돌려주거나 에러를 던진다. */
export type Filter = (request: ApiRequest, context: RequestContext, next: () => ApiResponse) => ApiResponse

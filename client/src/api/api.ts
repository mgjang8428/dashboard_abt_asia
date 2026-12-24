import { ApiError } from './apiError.ts'
import { callServer } from './callServer.ts'
import { refreshTokens } from './refreshTokens.ts'
import { tokenStore } from './tokenStore.ts'
import type { ApiRequest, ApiResponse } from './types.ts'

interface Options {
  /** 로그인 없이 부르는 API. 토큰을 보내지 않고, 401이어도 갱신하지 않는다. */
  anonymous?: boolean
}

/** 서버를 부른다. 200번대가 아니면 ApiError를 던진다. */
async function request<T>(config: ApiRequest, { anonymous = false }: Options = {}): Promise<ApiResponse<T>> {
  const response = anonymous ? await callServer(config) : await callWithToken(config)
  if (response.status < 200 || response.status >= 300) {
    throw ApiError.from(response)
  }
  return response as ApiResponse<T>
}

/** 토큰을 담아 부른다. 401이면 토큰을 갱신하고 한 번만 다시 부른다. */
async function callWithToken(config: ApiRequest): Promise<ApiResponse> {
  const { tokens } = tokenStore.getState()
  if (!tokens) {
    return callServer(config)
  }
  const response = await callServer({ ...config, token: tokens.accessToken })
  if (response.status !== 401) {
    return response
  }
  const { accessToken } = await refreshTokens(tokens)
  return callServer({ ...config, token: accessToken })
}

export const api = {
  get: <T>(url: string, params?: Record<string, string>, options?: Options) =>
    request<T>({ method: 'GET', url, params }, options),
  post: <T>(url: string, data?: unknown, options?: Options) =>
    request<T>({ method: 'POST', url, data }, options),
  put: <T>(url: string, data?: unknown, options?: Options) =>
    request<T>({ method: 'PUT', url, data }, options),
  delete: <T>(url: string, params?: Record<string, string>, options?: Options) =>
    request<T>({ method: 'DELETE', url, params }, options),
}

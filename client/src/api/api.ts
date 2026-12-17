import type { ApiRequest, ApiResponse } from './types.ts'

interface ScriptRun {
  withSuccessHandler(handler: (response: ApiResponse) => void): ScriptRun
  withFailureHandler(handler: (error: Error) => void): ScriptRun
  serverApi(request: ApiRequest): void
}

declare global {
  interface Window {
    google?: { script: { run: ScriptRun } }
  }
}

function request<T>(config: ApiRequest): Promise<ApiResponse<T>> {
  return new Promise((resolve, reject) => {
    const run = window.google?.script.run
    if (!run) {
      reject(new Error('GAS 환경이 아닙니다'))
      return
    }

    run
      .withSuccessHandler((res) => {
        if (res.status >= 200 && res.status < 300) {
          resolve(res as ApiResponse<T>)
        } else {
          reject(new Error(`${res.status}: ${res.data}`))
        }
      })
      .withFailureHandler(reject)
      .serverApi(config)
  })
}

export const api = {
  get: <T>(url: string, params?: Record<string, string>) =>
    request<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown) =>
    request<T>({ method: 'POST', url, data }),
  put: <T>(url: string, data?: unknown) =>
    request<T>({ method: 'PUT', url, data }),
  delete: <T>(url: string, params?: Record<string, string>) =>
    request<T>({ method: 'DELETE', url, params }),
}

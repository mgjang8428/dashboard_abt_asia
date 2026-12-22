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

/** google.script.run으로 서버를 부른다. 에러 응답도 그대로 돌려주고, 통신에 실패했을 때만 에러를 낸다. */
export function callServer(request: ApiRequest): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    const run = window.google?.script.run
    if (!run) {
      reject(new Error('GAS 환경이 아닙니다'))
      return
    }
    run.withSuccessHandler(resolve).withFailureHandler(reject).serverApi(request)
  })
}

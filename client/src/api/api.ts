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

export function api(
  request: ApiRequest,
  onSuccess: (response: ApiResponse) => void,
  onFailure: (error: Error) => void,
): void {
  const run = window.google?.script.run
  if (!run) {
    onFailure(new Error('GAS 환경이 아닙니다'))
    return
  }

  run
    .withSuccessHandler(onSuccess)
    .withFailureHandler(onFailure)
    .serverApi(request)
}
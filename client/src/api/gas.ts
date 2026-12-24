import type { ApiRequest, ApiResponse } from './types.ts'

interface ScriptRun {
  withSuccessHandler(handler: (response: ApiResponse) => void): ScriptRun
  withFailureHandler(handler: (error: Error) => void): ScriptRun
  serverApi(request: ApiRequest): void
}

/** GAS가 화면에 넣어 주는 객체. 로컬 개발 서버에는 없다. */
interface GoogleScript {
  run: ScriptRun
  url: {
    getLocation(handler: (location: { parameter: Record<string, string> }) => void): void
  }
  history: {
    replace(state: unknown, params: Record<string, string>, hash: string): void
  }
}

declare global {
  interface Window {
    google?: { script: GoogleScript }
  }
}

export function getGoogleScript(): GoogleScript | undefined {
  return window.google?.script
}

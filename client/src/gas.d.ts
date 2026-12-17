interface ApiResponse {
    status: number
    data: unknown
}

interface ScriptRun {
  withSuccessHandler(handler: (response: ApiResponse) => void): ScriptRun
  withFailureHandler(handler: (error: Error) => void): ScriptRun
  serverApi(request: { method: string; url: string }): void
}

interface Window {
  google?: { script: { run: ScriptRun } }
}
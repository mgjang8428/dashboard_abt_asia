export interface ApiRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  url: string
  params?: Record<string, string>
  data?: unknown
  /** 로그인하고 받은 AccessToken. */
  token?: string
}

export interface ApiResponse<T = unknown> {
  status: number
  data: T
}
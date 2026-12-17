export interface ApiRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  url: string
  params?: Record<string, string>
  data?: unknown
}

export interface ApiResponse<T = unknown> {
  status: number
  data: T
}
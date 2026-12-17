export interface ApiRequest {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE'
    url: string
    params?: Record<string, string>
    data?: unknown
}

export interface ApiResponse {
    status: number
    data: unknown
}

export type Handler = (request: ApiRequest) => ApiResponse
export type Routes = Record<string, Handler | undefined>

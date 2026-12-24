import type { ApiResponse } from './types.ts'

/** 서버가 돌려준 에러 응답. 화면에는 message를 보여주고, 종류는 status나 code로 구분한다. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  static from({ status, data }: ApiResponse): ApiError {
    const { code, message } = data as { code: string; message: string }
    return new ApiError(status, code, message)
  }
}

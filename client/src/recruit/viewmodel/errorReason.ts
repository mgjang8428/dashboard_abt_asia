import { ApiError } from '../../api/apiError.ts'

/** 서버가 알려준 이유가 있으면 그대로 쓰고, 통신 실패처럼 없으면 fallback을 보여준다. */
export function reason(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

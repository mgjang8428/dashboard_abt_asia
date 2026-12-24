import { ApiError } from '../../api/apiError.ts'

/** 저장에 실패했을 때 보여줄 안내. 서버가 알려준 이유가 있으면 그대로 쓴다. */
export function toErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : '저장하지 못했습니다. 다시 시도해 주세요'
}

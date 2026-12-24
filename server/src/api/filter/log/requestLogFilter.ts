import { container } from '../../../config/container.ts'
import type { Filter } from '../../types.ts'

/** 모든 API 요청의 결과와 걸린 시간을 DEBUG 로그로 남긴다. */
export const requestLogFilter: Filter = (_request, _context, next) => {
    const startedAt = Date.now()
    const response = next()
    container.cradle.logger.debug(`${response.status}, ${Date.now() - startedAt}ms`)
    return response
}

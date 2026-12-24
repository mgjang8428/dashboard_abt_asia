import { container } from '../../../config/container.ts'
import { parseFindLogRequest, parseLogDateRequest, toDailyLogResponse } from '../../dto/admin/logDto.ts'
import type { Handler } from '../../types.ts'

/** 로그가 있는 날짜를 최신순으로 돌려준다. */
export const getDates: Handler = () => ({ status: 200, data: container.cradle.systemLogService.findDates() })

/** 고른 날짜의 로그를 최신순으로 나눠서 돌려준다. */
export const getByDate: Handler = (request) => {
    const query = parseFindLogRequest(request)
    return { status: 200, data: toDailyLogResponse(container.cradle.systemLogService.findPage(query)) }
}

/** 고른 날짜의 로그를 모두 지운다(시트에서 실제로 지움). */
export const remove: Handler = (request) => {
    container.cradle.systemLogService.deleteByDate(parseLogDateRequest(request))
    return { status: 200, data: null }
}

/** 모든 날짜의 로그를 지운다(시트에서 실제로 지움). */
export const removeAll: Handler = () => {
    container.cradle.systemLogService.deleteAll()
    return { status: 200, data: null }
}

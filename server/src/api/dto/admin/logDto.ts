import { DomainError } from '../../../common/errors.ts'
import { LOG_LEVELS, type LogLevel } from '../../../common/logger/logger.ts'
import type { DailyLogResult, FindDailyLogQuery } from '../../../domain/log/dto/logDto.ts'
import type { ApiRequest } from '../../types.ts'

export interface DailyLogResponse {
    /** 최신순. */
    logs: { time: string, level: LogLevel, api: string, message: string }[]
    /** 그날 전체의 레벨별 로그 수. */
    counts: Record<LogLevel, number>
    /** 이어서 볼 때 before로 보낼 값. 더 없으면 null. */
    next_before: number | null
    /** 사람이 고쳐서 읽을 수 없는 셀이 있는지. */
    has_unreadable: boolean
}

/** 볼 날짜와 조건. level과 before는 보내지 않아도 된다. */
export function parseFindLogRequest(request: ApiRequest): FindDailyLogQuery {
    const date = parseLogDateRequest(request)
    const { level, before } = request.params ?? {}
    const foundLevel = LOG_LEVELS.find((name) => name === level) ?? null
    if (level !== undefined && foundLevel === null) {
        throw new DomainError('level이(가) 올바르지 않습니다')
    }
    if (before !== undefined && !/^[1-9]\d{0,8}$/.test(before)) {
        throw new DomainError('before이(가) 올바르지 않습니다')
    }
    return { date, level: foundLevel, before: before === undefined ? null : Number(before) }
}

/** 보거나 지울 날짜. `2026-12-24` 형식의 실제 날짜여야 한다. */
export function parseLogDateRequest({ params }: ApiRequest): string {
    const date: unknown = params?.date
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !isRealDate(date)) {
        throw new DomainError('date이(가) 올바르지 않습니다')
    }
    return date
}

export function toDailyLogResponse({ logs, counts, next_before, has_unreadable }: DailyLogResult): DailyLogResponse {
    return { logs: logs.map(({ time, level, api, message }) => ({ time, level, api, message })), counts, next_before, has_unreadable }
}

/** 2월 30일처럼 없는 날짜인지 확인한다. */
function isRealDate(date: string): boolean {
    const parsed = new Date(`${date}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)
}

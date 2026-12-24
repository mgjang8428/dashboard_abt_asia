import type { LogLevel } from '../../../common/logger/logger.ts'
import type { LogCounts, LogEntry } from '../entity/dailyLog.ts'

/** 하루의 로그를 나눠 볼 때의 조건. */
export interface FindDailyLogQuery {
    date: string
    /** null이면 모든 레벨. */
    level: LogLevel | null
    /** 이 순번보다 작은 묶음부터 본다. null이면 가장 최근부터. */
    before: number | null
}

/** 하루의 로그 중 한 번에 불러온 만큼. */
export interface DailyLogResult {
    /** 최신순. */
    logs: LogEntry[]
    /** 그날 전체의 레벨별 로그 수. */
    counts: LogCounts
    /** 이어서 볼 때 before로 쓸 순번. 더 없으면 null. */
    next_before: number | null
    /** 불러온 묶음에 사람이 고쳐서 읽을 수 없는 셀이 있는지. */
    has_unreadable: boolean
}

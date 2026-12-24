import type { Fields } from '../../../common/fields.ts'
import { LOG_LEVELS, type LogLevel } from '../../../common/logger/logger.ts'

/** 셀 하나에 쓰는 최대 글자 수. Google Sheets는 50,000자까지 넣을 수 있다. */
const MAX_CELL_LENGTH = 45_000

/** 로그 셀에 들어가는 로그 하나. */
export interface LogEntry {
    /** `14:03:21` */
    time: string
    level: LogLevel
    /** `GET /me` */
    api: string
    message: string
}

/** 레벨별 로그 수. */
export type LogCounts = Record<LogLevel, number>

/** 로그 셀을 읽지 않고 알 수 있는 묶음의 정보. */
export interface DailyLogIndex {
    row_number: number
    date: string
    part: number
    counts: LogCounts
}

/** 레벨마다 값을 구해 레벨별 로그 수를 만든다. */
export function toLogCounts(count: (level: LogLevel) => number): LogCounts {
    return Object.fromEntries(LOG_LEVELS.map((level) => [level, count(level)])) as LogCounts
}

/** 하루의 로그 묶음. 셀 하나에 다 들어가지 않으면 같은 날짜로 순번을 늘려 나눈다. */
export class DailyLog {
    /** 시트의 행 번호. 저장하기 전에는 null. 행을 지우면 바뀌므로 잠금 안에서만 쓴다. */
    readonly row_number: number | null
    /** `2026-12-24` */
    readonly date: string
    /** 1부터. */
    readonly part: number
    /** 오래된 것부터. 사람이 셀을 고쳐 읽을 수 없으면 null. */
    readonly logs: LogEntry[] | null

    constructor(fields: Fields<DailyLog>) {
        this.row_number = fields.row_number
        this.date = fields.date
        this.part = fields.part
        this.logs = fields.logs
    }

    /** 저장할 새 묶음을 만든다. */
    static create(date: string, part: number): DailyLog {
        return new DailyLog({ row_number: null, date, part, logs: [] })
    }

    /** 레벨별 로그 수를 센다. */
    countLogs(): LogCounts {
        return toLogCounts((level) => (this.logs ?? []).filter((log) => log.level === level).length)
    }

    /** 레벨과 내용이 같은 로그가 있는지 확인한다. 읽을 수 없는 묶음이면 false. */
    has({ level, message }: LogEntry): boolean {
        return this.logs?.some((log) => log.level === level && log.message === message) ?? false
    }

    /** 로그를 덧붙인다. 셀이 넘치거나 읽을 수 없는 묶음이면 그대로 두고 false를 반환한다. */
    add(entry: LogEntry): boolean {
        if (!this.logs) {
            return false
        }
        if (this.logs.length > 0 && JSON.stringify([...this.logs, entry]).length > MAX_CELL_LENGTH) {
            return false
        }
        this.logs.push(entry)
        return true
    }
}

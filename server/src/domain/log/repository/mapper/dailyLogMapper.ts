import { LOG_LEVELS } from '../../../../common/logger/logger.ts'
import type { SheetRecord, SheetRow } from '../../../../common/sheet/sheetFormat.ts'
import { DailyLog, toLogCounts, type DailyLogIndex, type LogEntry } from '../../entity/dailyLog.ts'

/** 엔티티의 값 이름 → `시스템_로그` 탭의 열 이름. */
export const DAILY_LOG_COLUMNS = {
    date: '날짜',
    part: '순번',
    DEBUG: 'DEBUG',
    INFO: 'INFO',
    WARN: 'WARN',
    ERROR: 'ERROR',
    logs: '로그',
} as const

export const DAILY_LOG_HEADERS = Object.values(DAILY_LOG_COLUMNS)

/** 로그 셀을 뺀 열. */
export const DAILY_LOG_INDEX_HEADERS = DAILY_LOG_HEADERS.filter((header) => header !== DAILY_LOG_COLUMNS.logs)

export class DailyLogMapper {
    /** 시트 행을 로그 묶음으로 바꾼다. */
    toEntity({ rowNumber, record }: SheetRow): DailyLog {
        return new DailyLog({
            row_number: rowNumber,
            date: this.toDate(record),
            part: this.toCount(record[DAILY_LOG_COLUMNS.part]),
            logs: this.toLogs(record[DAILY_LOG_COLUMNS.logs]),
        })
    }

    /** 로그 셀을 뺀 행을 묶음의 정보로 바꾼다. */
    toIndex({ rowNumber, record }: SheetRow): DailyLogIndex {
        return {
            row_number: rowNumber,
            date: this.toDate(record),
            part: this.toCount(record[DAILY_LOG_COLUMNS.part]),
            counts: toLogCounts((level) => this.toCount(record[DAILY_LOG_COLUMNS[level]])),
        }
    }

    toRecord(dailyLog: DailyLog): SheetRecord {
        const { date, part, logs } = dailyLog
        const counts = dailyLog.countLogs()
        return {
            [DAILY_LOG_COLUMNS.date]: date,
            [DAILY_LOG_COLUMNS.part]: String(part),
            ...Object.fromEntries(LOG_LEVELS.map((level) => [DAILY_LOG_COLUMNS[level], String(counts[level])])),
            [DAILY_LOG_COLUMNS.logs]: JSON.stringify(logs),
        }
    }

    /** 날짜 셀로 바뀌어 시각이 붙어 있어도 날짜만 꺼낸다. */
    private toDate(record: SheetRecord): string {
        return record[DAILY_LOG_COLUMNS.date].slice(0, 10)
    }

    /** 순번이나 건수가 잘못된 행 때문에 로그가 멈추지 않게 0으로 본다. */
    private toCount(value: string): number {
        const count = Number(value)
        return Number.isInteger(count) && count > 0 ? count : 0
    }

    /** 로그 배열이 아니면 null. */
    private toLogs(json: string): LogEntry[] | null {
        try {
            const logs: unknown = JSON.parse(json)
            return Array.isArray(logs) && logs.every((log) => this.isLogEntry(log)) ? logs : null
        } catch {
            return null
        }
    }

    private isLogEntry(value: unknown): value is LogEntry {
        const { time, level, api, message } = (value ?? {}) as Record<string, unknown>
        return LOG_LEVELS.some((name) => name === level) && [time, api, message].every((text) => typeof text === 'string')
    }
}

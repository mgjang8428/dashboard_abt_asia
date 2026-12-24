import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger, LogRecord } from '../../../common/logger/logger.ts'
import type { DailyLogResult, FindDailyLogQuery } from '../dto/logDto.ts'
import { DailyLog, toLogCounts, type DailyLogIndex, type LogEntry } from '../entity/dailyLog.ts'
import type { DailyLogRepository } from '../repository/dailyLogRepository.ts'
import type { SettingService } from '../../setting/service/settingService.ts'

/** 로그를 쓰려고 응답이 오래 늦어지지 않게, 다른 작업보다 짧게 기다린다. */
const LOCK_WAIT_MS = 3_000
const MAX_API_LENGTH = 200
const MAX_MESSAGE_LENGTH = 1_000
/** 한 번에 불러올 로그 수. 묶음 단위로 읽으므로 조금 더 많을 수 있다. */
const PAGE_SIZE = 200
/** 로그를 보관하는 날 수. */
const KEEP_DAYS = 30

/** 시트에 쓸 로그 하나. once면 쓰려는 셀에 같은 내용이 있을 때 쓰지 않는다. */
interface PendingLog {
    entry: LogEntry
    once: boolean
}

export interface SystemLogServiceDeps {
    logger: Logger
    dailyLogRepository: DailyLogRepository
    settingService: SettingService
    lock: Lock
}

export class SystemLogService {
    private readonly logger: Logger
    private readonly dailyLogRepository: DailyLogRepository
    private readonly settingService: SettingService
    private readonly lock: Lock

    constructor({ logger, dailyLogRepository, settingService, lock }: SystemLogServiceDeps) {
        this.logger = logger
        this.dailyLogRepository = dailyLogRepository
        this.settingService = settingService
        this.lock = lock
    }

    /** 요청 하나에서 모인 로그를 한 번에 저장한다. 실패해도 에러를 내지 않고 GAS 실행 기록에만 남긴다. */
    save(api: string): void {
        const records = this.logger.take()
        try {
            const entriesByDate = this.toEntriesByDate(this.filterBySetting(records), api)
            // 남길 것이 없거나 이미 적힌 내용뿐이면 잠금을 걸지 않는다
            if (this.isAllWritten(entriesByDate)) {
                return
            }
            this.lock.run(() => {
                const newDates = [...entriesByDate].filter(([date, logs]) => this.append(date, logs)).map(([date]) => date)
                // 새 로그를 잃지 않게 저장을 마친 뒤에 지운다
                newDates.forEach((date) => this.dailyLogRepository.deleteBefore(this.subtractDays(date, KEEP_DAYS)))
            }, LOCK_WAIT_MS)
        } catch (error) {
            console.error(`시스템 로그 저장·정리 실패: ${String(error)}`)
        }
    }

    /** 로그가 있는 날짜를 최신순으로 찾는다. */
    findDates(): string[] {
        return this.dailyLogRepository.findDates()
    }

    /** 그날의 로그를 최신순으로 한 번에 볼 만큼만 찾는다. */
    findPage({ date, level, before }: FindDailyLogQuery): DailyLogResult {
        const indexes = this.dailyLogRepository.findIndexes(date)
        const targets = indexes
            .filter(({ part, counts }) => (before === null || part < before) && (level === null || counts[level] > 0))
            .sort((a, b) => b.part - a.part)
        const page = this.takePage(targets, ({ counts }) => (level === null ? this.sum(Object.values(counts)) : counts[level]))
        const dailyLogs = this.dailyLogRepository.findByIndexes(page)
        return {
            logs: dailyLogs.flatMap(({ logs }) => [...logs ?? []].reverse()).filter((log) => level === null || log.level === level),
            counts: toLogCounts((name) => this.sum(indexes.map(({ counts }) => counts[name]))),
            next_before: page.length < targets.length ? page.at(-1)!.part : null,
            has_unreadable: dailyLogs.some(({ logs }) => logs === null),
        }
    }

    /** 그날의 로그를 시트에서 실제로 지운다. 로그가 없으면 아무것도 하지 않는다. */
    deleteByDate(date: string): void {
        if (this.lock.run(() => this.dailyLogRepository.deleteByDate(date)) > 0) {
            this.logger.warn(`로그 삭제: ${date}`)
        }
    }

    /** 모든 로그를 시트에서 실제로 지운다. 지울 행이 없으면 아무것도 남기지 않는다. */
    deleteAll(): void {
        if (this.lock.run(() => this.dailyLogRepository.deleteAll()) > 0) {
            this.logger.warn('전체 로그 삭제')
        }
    }

    /** 설정에서 끈 레벨을 뺀다. WARN과 ERROR는 항상 남긴다. */
    private filterBySetting(records: LogRecord[]): LogRecord[] {
        if (records.every(({ level }) => level === 'WARN' || level === 'ERROR')) {
            return records
        }
        const { log_debug, log_info } = this.settingService.find()
        return records.filter(({ level }) => (level !== 'DEBUG' || log_debug) && (level !== 'INFO' || log_info))
    }

    /** 날짜별로 나눠 셀에 넣을 모양으로 바꾼다. */
    private toEntriesByDate(records: LogRecord[], api: string): Map<string, PendingLog[]> {
        const entriesByDate = new Map<string, PendingLog[]>()
        for (const { created_at, level, message, once = false } of records) {
            const date = created_at.slice(0, 10)
            const entry = {
                time: created_at.slice(11, 19), level, api: api.slice(0, MAX_API_LENGTH), message: message.slice(0, MAX_MESSAGE_LENGTH),
            }
            entriesByDate.set(date, [...entriesByDate.get(date) ?? [], { entry, once }])
        }
        return entriesByDate
    }

    /** 모두 한 번만 적는 로그이고 그날의 마지막 묶음에 이미 있는지 확인한다. 쓸 로그가 없어도 true. */
    private isAllWritten(entriesByDate: Map<string, PendingLog[]>): boolean {
        return [...entriesByDate].every(([date, logs]) => {
            if (!logs.every(({ once }) => once)) {
                return false
            }
            const last = this.dailyLogRepository.findLast(date)
            return logs.every(({ entry }) => last?.has(entry))
        })
    }

    /** 그날의 마지막 묶음에 덧붙인다. 셀이 넘치거나 읽을 수 없으면 다음 순번으로 새 묶음을 만든다. 그날의 첫 로그였으면 true를 반환한다. */
    private append(date: string, logs: PendingLog[]): boolean {
        const last = this.dailyLogRepository.findLast(date)
        let current = last ?? DailyLog.create(date, 1)
        let changed = false
        for (const { entry, once } of logs) {
            // 잠금을 기다리는 동안 다른 요청이 적었을 수 있어 여기서 확인한다
            if (once && current.has(entry)) {
                continue
            }
            if (!current.add(entry)) {
                if (changed) {
                    this.store(current)
                }
                current = DailyLog.create(date, current.part + 1)
                current.add(entry)
            }
            changed = true
        }
        if (changed) {
            this.store(current)
        }
        return last === null
    }

    /** 앞에서부터 PAGE_SIZE건이 찰 때까지 고른다. 순번이 같은 묶음은 나누지 않는다. */
    private takePage(indexes: DailyLogIndex[], count: (index: DailyLogIndex) => number): DailyLogIndex[] {
        let total = 0
        const end = indexes.findIndex((index, i) => {
            if (total >= PAGE_SIZE && index.part !== indexes[i - 1].part) {
                return true
            }
            total += count(index)
            return false
        })
        return end === -1 ? indexes : indexes.slice(0, end)
    }

    private sum(values: number[]): number {
        return values.reduce((total, value) => total + value, 0)
    }

    private subtractDays(date: string, days: number): string {
        const result = new Date(`${date}T00:00:00Z`)
        result.setUTCDate(result.getUTCDate() - days)
        return result.toISOString().slice(0, 10)
    }

    private store(dailyLog: DailyLog): void {
        if (dailyLog.row_number === null) {
            this.dailyLogRepository.insert(dailyLog)
        } else {
            this.dailyLogRepository.update(dailyLog)
        }
    }
}

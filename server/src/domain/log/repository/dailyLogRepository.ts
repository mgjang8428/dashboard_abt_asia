import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { DailyLog, DailyLogIndex } from '../entity/dailyLog.ts'
import { DAILY_LOG_INDEX_HEADERS, type DailyLogMapper } from './mapper/dailyLogMapper.ts'

export interface DailyLogRepositoryDeps {
    logSheet: SheetClient
    dailyLogMapper: DailyLogMapper
}

/** 로그를 `시스템_로그` 탭에 저장한다. 로그 셀이 크므로 로그를 뺀 열만 먼저 읽고, 필요한 행의 로그만 읽는다. */
export class DailyLogRepository {
    private readonly logSheet: SheetClient
    private readonly dailyLogMapper: DailyLogMapper

    constructor({ logSheet, dailyLogMapper }: DailyLogRepositoryDeps) {
        this.logSheet = logSheet
        this.dailyLogMapper = dailyLogMapper
    }

    insert(dailyLog: DailyLog): void {
        this.logSheet.append(this.dailyLogMapper.toRecord(dailyLog))
    }

    /** 로그가 있는 날짜를 최신순으로 찾는다. */
    findDates(): string[] {
        const dates = new Set(this.readIndexes().map(({ date }) => date).filter((date) => date !== ''))
        return [...dates].sort().reverse()
    }

    /** 그날의 묶음을 로그 없이 정보만 찾는다. */
    findIndexes(date: string): DailyLogIndex[] {
        return this.readIndexes().filter((index) => index.date === date)
    }

    /** 고른 묶음을 로그까지 찾는다. */
    findByIndexes(indexes: readonly DailyLogIndex[]): DailyLog[] {
        return this.logSheet.readRows(indexes.map(({ row_number }) => row_number))
            .map((row) => this.dailyLogMapper.toEntity(row))
            // 두 번 읽는 사이에 다른 날짜의 행이 지워져 행이 밀렸을 수 있다
            .filter(({ row_number, date, part }) =>
                indexes.some((index) => index.row_number === row_number && index.date === date && index.part === part))
    }

    /** 그날의 마지막 묶음을 찾는다. 없으면 null. */
    findLast(date: string): DailyLog | null {
        const indexes = this.findIndexes(date)
        if (indexes.length === 0) {
            return null
        }
        return this.findByIndexes([indexes.reduce((max, index) => (index.part >= max.part ? index : max))])[0]
    }

    /** 찾았던 행을 덮어쓴다. 찾기부터 한 잠금 안에서 해야 한다. */
    update(dailyLog: DailyLog): void {
        this.logSheet.updateRow(dailyLog.row_number!, this.dailyLogMapper.toRecord(dailyLog))
    }

    /** 그날의 행을 시트에서 실제로 지우고, 지운 행 수를 반환한다. */
    deleteByDate(date: string): number {
        return this.deleteRows(this.findIndexes(date))
    }

    /** 날짜와 상관없이 모든 행을 시트에서 실제로 지우고, 지운 행 수를 반환한다. */
    deleteAll(): number {
        return this.logSheet.deleteAllRows()
    }

    /** 이 날짜보다 오래된 행을 시트에서 실제로 지운다. 날짜 형식이 아닌 행은 남긴다. */
    deleteBefore(date: string): void {
        this.deleteRows(this.readIndexes().filter((index) => /^\d{4}-\d{2}-\d{2}$/.test(index.date) && index.date < date))
    }

    private deleteRows(indexes: readonly DailyLogIndex[]): number {
        this.logSheet.deleteRows(indexes.map(({ row_number }) => row_number))
        return indexes.length
    }

    /** 모든 행에서 로그 셀만 빼고 읽는다. */
    private readIndexes(): DailyLogIndex[] {
        return this.logSheet.readColumns(DAILY_LOG_INDEX_HEADERS).map((row) => this.dailyLogMapper.toIndex(row))
    }
}

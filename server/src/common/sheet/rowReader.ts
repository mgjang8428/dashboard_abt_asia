import type { Logger } from '../logger/logger.ts'
import { InvalidCellError, type SheetRecord, type SheetTable } from './sheetFormat.ts'

/** 번호 칸이 잘못돼 읽을 수 없는 행. */
export interface InvalidRow {
    sheetName: string
    /** 시트의 실제 행 번호. */
    rowNumber: number
    column: string
    /** 읽은 그대로의 값. 관련된 사람을 찾는 데만 쓰고 로그에는 남기지 않는다. */
    record: SheetRecord
}

export interface RowReaderDeps {
    logger: Logger
}

/** 사람이 고치는 탭의 행을 엔티티로 바꾼다. 한 행이 잘못돼도 나머지는 읽을 수 있게, 읽을 수 없는 행은 건너뛰고 로그를 남긴다. */
export class RowReader {
    /** 이미 로그를 남긴 행. 요청 하나에서 같은 탭을 여러 번 읽어도 한 번만 남긴다. */
    private readonly reported = new Set<string>()
    private readonly logger: Logger

    constructor({ logger }: RowReaderDeps) {
        this.logger = logger
    }

    read<T>({ sheetName, rows }: SheetTable, toEntity: (record: SheetRecord) => T): { entities: T[], invalidRows: InvalidRow[] } {
        const entities: T[] = []
        const invalidRows: InvalidRow[] = []
        for (const { rowNumber, record } of rows) {
            try {
                entities.push(toEntity(record))
            } catch (error) {
                if (!(error instanceof InvalidCellError)) {
                    throw error
                }
                invalidRows.push({ sheetName, rowNumber, column: error.column, record })
            }
        }
        invalidRows.forEach((row) => this.report(row))
        return { entities, invalidRows }
    }

    /** 개인 정보가 남지 않도록 위치만 적는다. */
    private report({ sheetName, rowNumber, column }: InvalidRow): void {
        const message = `'${sheetName}' 탭 ${rowNumber}행을 건너뜁니다: ${column} 값이 숫자가 아닙니다`
        if (!this.reported.has(message)) {
            this.reported.add(message)
            this.logger.warnOnce(message)
        }
    }
}

/** 읽을 수 없는 행이 있으면 보여줄 안내. */
export function toInvalidRowsMessage(rows: readonly InvalidRow[]): string {
    const places = rows.map(({ rowNumber, column }) => `${rowNumber}행의 ${column}`).join(', ')
    return `'${rows[0].sheetName}' 탭에 잘못된 값이 있어 저장할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: ${places}`
}

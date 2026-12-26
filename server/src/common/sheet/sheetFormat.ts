import { formatDateTime } from '../dateTime.ts'
import { ConfigError } from '../errors.ts'

/** 번호 칸의 값이 정수가 아님. */
export class InvalidCellError extends Error {
    readonly column: string

    constructor(column: string, value: string) {
        super(`${column} 값이 숫자가 아닙니다: '${value}'`)
        this.name = 'InvalidCellError'
        this.column = column
    }
}

/** 시트 한 행을 헤더 이름 → 문자열 값으로 바꾼 것. */
export type SheetRecord = Record<string, string>

export interface SheetRow {
    /** 시트의 실제 행 번호(1부터, 헤더가 1행). */
    rowNumber: number
    record: SheetRecord
}

export interface SheetTable {
    sheetName: string
    /** 시트 1행의 헤더. 시트에 있는 순서 그대로. */
    headers: string[]
    rows: SheetRow[]
}

/** 한 행에서 이어진 열에 쓸 값. */
export interface CellGroup {
    /** 시작 열 번호(1부터). */
    column: number
    values: string[]
}

/** 셀 값을 문자열로 바꾼다. 날짜 셀은 `formatDateTime` 형식으로 바꾼다. */
export function cellToString(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }
    if (value instanceof Date) {
        return formatDateTime(value)
    }
    return String(value).trim()
}

/**
 * 시트 값(getValues 결과)을 헤더 이름 기준으로 읽는다.
 * 필요한 헤더가 없으면 빠진 헤더 이름을 모두 담아 에러를 낸다. 빈 행은 건너뛴다.
 */
export function parseSheetTable(sheetName: string, values: unknown[][], requiredHeaders: readonly string[]): SheetTable {
    // 한글은 똑같아 보여도 자모가 나뉘어 있을 수 있어(NFD) 완성형으로 맞춘다
    const headers = (values[0] ?? []).map((cell) => cellToString(cell).normalize('NFC'))
    const missing = requiredHeaders.filter((header) => !headers.includes(header))
    if (missing.length > 0) {
        throw new ConfigError(`'${sheetName}' 탭에 헤더가 없습니다: ${missing.join(', ')}`)
    }

    const rows: SheetRow[] = []
    values.slice(1).forEach((cells, index) => {
        const record: SheetRecord = {}
        headers.forEach((header, column) => {
            if (header !== '') {
                record[header] = cellToString(cells[column])
            }
        })
        if (Object.values(record).some((value) => value !== '')) {
            rows.push({ rowNumber: index + 2, record })
        }
    })
    return { sheetName, headers, rows }
}

/** record를 시트 헤더 순서대로 놓고, 이어진 열끼리 묶는다. record에 없는 열은 건드리지 않도록 뺀다. */
export function toCellGroups(headers: readonly string[], record: SheetRecord): CellGroup[] {
    const groups: CellGroup[] = []
    headers.forEach((header, index) => {
        if (!Object.hasOwn(record, header)) {
            return
        }
        const column = index + 1
        const last = groups.at(-1)
        if (last && last.column + last.values.length === column) {
            last.values.push(record[header])
        } else {
            groups.push({ column, values: [record[header]] })
        }
    })
    return groups
}

/** 시트에서 읽은 문자열을 정수로 바꾼다. 정수가 아니면 열 이름을 담아 에러를 낸다. */
export function toNum(value: string, column: string): number {
    const num = Number(value)
    if (value === '' || !Number.isInteger(num)) {
        throw new InvalidCellError(column, value)
    }
    return num
}

/** 번호 열의 다음 번호. 마지막으로 매긴 번호(lastNum)와 시트의 최대 번호(소프트 삭제된 행 포함) 중 큰 값 + 1이다. */
export function nextNum(table: SheetTable, numColumn: string, lastNum: number): number {
    return table.rows.reduce((max, { record }) => Math.max(max, toNum(record[numColumn], numColumn)), lastNum) + 1
}

/** 번호 칸을 정수로 읽는다. 정수가 아니면 에러를 내지 않고 null. `02`, `2.0`도 toNum처럼 2로 본다. */
export function toReadableNum(value: string): number | null {
    const num = Number(value)
    return value !== '' && Number.isInteger(num) ? num : null
}

/** nextNum과 같지만, 번호가 잘못된 행은 에러를 내지 않고 비교에서 뺀다. 일괄 추가에 쓴다. */
export function nextReadableNum(table: SheetTable, numColumn: string, lastNum: number): number {
    return table.rows.reduce((max, { record }) => Math.max(max, toReadableNum(record[numColumn]) ?? max), lastNum) + 1
}

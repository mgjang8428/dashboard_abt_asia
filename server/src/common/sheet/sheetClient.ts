import { ConfigError } from '../errors.ts'
import { nextNum, nextReadableNum, parseSheetTable, toCellGroups, toNum, toReadableNum, type SheetRecord, type SheetRow, type SheetTable } from './sheetFormat.ts'

const CLEANED_DATA_SHEETS = 'CLEANED_DATA_SHEETS'

/** 탭마다 마지막으로 매긴 번호를 적어 두는 탭. */
const SEQUENCE_SHEET = 'sequences'
const SEQUENCE_HEADERS = ['table', 'last_num'] as const

/** 시트의 빈 행이 모자랄 때 늘리는 행 수. */
const SPARE_ROWS = 100

/** 정제 스프레드시트의 탭 하나를 헤더 이름 기준으로 읽고 쓴다. 탭과 헤더는 만들지 않는다. */
export interface SheetClient {
    /** numColumn에 다음 번호를 매겨 새 행으로 저장하고, 번호가 들어간 record를 반환한다. */
    insert(numColumn: string, record: SheetRecord): SheetRecord
    /**
     * numColumn에 번호를 차례로 매겨 여러 행을 한 번에 저장하고, 번호가 들어간 record들을 반환한다.
     * insert와 달리 번호가 잘못된 행이 있어도 읽을 수 있는 번호만 비교해 저장한다.
     */
    insertAll(numColumn: string, records: readonly SheetRecord[]): SheetRecord[]
    /** 번호를 매기지 않고 맨 아래에 새 행으로 저장한다. */
    append(record: SheetRecord): void
    /** 번호를 매기지 않고 맨 아래에 여러 행을 한 번에 저장한다. 빈 목록이면 시트를 부르지 않는다. */
    appendAll(records: readonly SheetRecord[]): void
    /** 탭 전체를 읽는다. */
    read(): SheetTable
    /** 모든 행에서 이 열들만 읽는다. 셀이 큰 탭에서 필요한 행을 찾을 때 쓴다. */
    readColumns(columns: readonly string[]): SheetRow[]
    /** 행 번호로 그 행만 읽는다. 빈 행은 뺀다. */
    readRows(rowNumbers: readonly number[]): SheetRow[]
    /** keyColumn 값이 같은 행을 찾아 덮어쓴다. record에 없는 열(사람이 추가한 메모 등)은 그대로 둔다. */
    update(keyColumn: string, record: SheetRecord): void
    /**
     * keyColumn 값이 같은 행들을 한 번에 덮어쓴다. 번호는 숫자로 비교한다(`02`와 `2`는 같은 번호).
     * 없는 행이 있거나 같은 행이 둘 이상인 번호가 하나라도 있으면 아무것도 쓰지 않고 ConfigError를 낸다.
     * 바뀌는 첫 행부터 마지막 행까지 record에 있는 열만 쓰고, 사이의 행은 읽은 값을 그대로 쓴다.
     */
    updateAll(keyColumn: string, records: readonly SheetRecord[]): void
    /** 행 번호로 덮어쓴다. 행 번호는 바뀔 수 있으므로 읽기부터 한 잠금 안에서 쓴다. */
    updateRow(rowNumber: number, record: SheetRecord): void
    /** keyColumn 값이 keys에 있는 행을 시트에서 실제로 지운다. 소프트 삭제하는 데이터에는 쓰지 않는다. */
    delete(keyColumn: string, keys: readonly string[]): void
    /**
     * 행 번호로 시트에서 실제로 지운다. 이어진 행은 한 번에 지운다.
     * 한 묶음을 지울 때마다 onDeleted에 그 행 수를 넘긴다. 도중에 실패해도 지운 수를 알 수 있다.
     */
    deleteRows(rowNumbers: readonly number[], onDeleted?: (count: number) => void): void
    /** 헤더만 남기고 아래의 모든 행을 시트에서 실제로 지운 뒤, 지운 행 수를 반환한다. */
    deleteAllRows(): number
    /** sequences에 이 탭의 행이 있고 last_num이 숫자인지 확인한다. 아니면 에러를 낸다. 아무것도 쓰지 않는다. */
    checkLastNum(): void
    /** sequences의 last_num이 numColumn의 가장 큰 번호보다 작으면 그 번호로 올린다. 행을 지우기 전에 부르면 지운 번호를 다시 쓰지 않는다. */
    raiseLastNum(numColumn: string): void
    /**
     * sequences의 last_num을 남은 행의 numColumn과 referencedNums(다른 탭이 가리키는 번호) 중 가장 큰 값(없으면 0)으로 바꾼다.
     * 아무도 쓰지 않는 지운 번호는 다시 쓰게 된다.
     */
    resetLastNum(numColumn: string, referencedNums: readonly number[]): void
}

/** SpreadsheetApp으로 실제 스프레드시트를 읽고 쓰는 SheetClient. */
export class GoogleSheetClient implements SheetClient {
    private readonly sheetName: string
    private readonly requiredHeaders: readonly string[]

    constructor(sheetName: string, requiredHeaders: readonly string[]) {
        this.sheetName = sheetName
        this.requiredHeaders = requiredHeaders
    }

    insert(numColumn: string, record: SheetRecord): SheetRecord {
        const sheet = this.openSheet(this.sheetName)
        const table = this.readTable(sheet)
        const inserted = { ...record, [numColumn]: String(this.takeNums(1, (lastNum) => nextNum(table, numColumn, lastNum))) }
        this.writeRow(sheet, this.prepareNextRow(sheet), table.headers, inserted)
        return inserted
    }

    insertAll(numColumn: string, records: readonly SheetRecord[]): SheetRecord[] {
        if (records.length === 0) {
            return []
        }
        const sheet = this.openSheet(this.sheetName)
        const table = this.readTable(sheet)
        const first = this.takeNums(records.length, (lastNum) => nextReadableNum(table, numColumn, lastNum))
        const inserted = records.map((record, index) => ({ ...record, [numColumn]: String(first + index) }))
        this.writeNewRows(sheet, table.headers, inserted)
        return inserted
    }

    append(record: SheetRecord): void {
        const sheet = this.openSheet(this.sheetName)
        this.writeRow(sheet, this.prepareNextRow(sheet), this.readHeaders(sheet), record)
    }

    appendAll(records: readonly SheetRecord[]): void {
        if (records.length === 0) {
            return
        }
        const sheet = this.openSheet(this.sheetName)
        this.writeNewRows(sheet, this.readHeaders(sheet), records)
    }

    read(): SheetTable {
        return this.readTable(this.openSheet(this.sheetName))
    }

    readColumns(columns: readonly string[]): SheetRow[] {
        const sheet = this.openSheet(this.sheetName)
        const headers = this.readHeaders(sheet)
        const lastRow = sheet.getLastRow()
        // 이어진 열은 한 번에 읽는다
        const groups = toCellGroups(headers, Object.fromEntries(columns.map((column) => [column, column])))
        const values = groups.map((group) => sheet.getRange(1, group.column, lastRow, group.values.length).getValues())
        const rows = Array.from({ length: lastRow }, (_, index) => values.flatMap((cells) => cells[index]))
        return parseSheetTable(this.sheetName, rows, columns).rows
    }

    readRows(rowNumbers: readonly number[]): SheetRow[] {
        const sheet = this.openSheet(this.sheetName)
        const headers = this.readHeaders(sheet)
        return rowNumbers.flatMap((rowNumber) => {
            const [cells] = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()
            return parseSheetTable(this.sheetName, [headers, cells], this.requiredHeaders).rows.map(({ record }) => ({ rowNumber, record }))
        })
    }

    update(keyColumn: string, record: SheetRecord): void {
        const sheet = this.openSheet(this.sheetName)
        const table = this.readTable(sheet)
        const row = table.rows.find((candidate) => candidate.record[keyColumn] === record[keyColumn])
        if (!row) {
            throw new ConfigError(`'${this.sheetName}' 탭에 ${keyColumn} 값이 같은 행이 없습니다`)
        }
        this.writeRow(sheet, row.rowNumber, table.headers, record)
    }

    updateAll(keyColumn: string, records: readonly SheetRecord[]): void {
        if (records.length === 0) {
            return
        }
        const sheet = this.openSheet(this.sheetName)
        const table = this.readTable(sheet)
        const keyOf = (record: SheetRecord) => toReadableNum(record[keyColumn]) ?? record[keyColumn]
        const rowNumbers = new Map<number | string, number[]>()
        for (const { rowNumber, record } of table.rows) {
            const key = keyOf(record)
            rowNumbers.set(key, [...rowNumbers.get(key) ?? [], rowNumber])
        }
        const changes = new Map(records.map((record) => {
            const found = rowNumbers.get(keyOf(record)) ?? []
            if (found.length !== 1) {
                const problem = found.length === 0 ? '행이 없습니다' : '행이 둘 이상입니다'
                throw new ConfigError(`'${this.sheetName}' 탭에 ${keyColumn} 값이 같은 ${problem}`)
            }
            return [found[0], record]
        }))
        this.writeSpan(sheet, table.headers, changes)
    }

    updateRow(rowNumber: number, record: SheetRecord): void {
        const sheet = this.openSheet(this.sheetName)
        this.writeRow(sheet, rowNumber, this.readHeaders(sheet), record)
    }

    delete(keyColumn: string, keys: readonly string[]): void {
        const sheet = this.openSheet(this.sheetName)
        const rows = this.readTable(sheet).rows.filter(({ record }) => keys.includes(record[keyColumn]))
        this.removeRows(sheet, rows.map(({ rowNumber }) => rowNumber))
    }

    deleteRows(rowNumbers: readonly number[], onDeleted?: (count: number) => void): void {
        this.removeRows(this.openSheet(this.sheetName), rowNumbers, onDeleted)
    }

    deleteAllRows(): number {
        const sheet = this.openSheet(this.sheetName)
        // 필요한 헤더가 없으면 여기서 에러가 나서 지우지 않는다
        this.readHeaders(sheet)
        const lastRow = sheet.getLastRow()
        const count = lastRow - 1
        if (count <= 0) {
            return 0
        }
        this.keepSpareRow(sheet, count)
        sheet.deleteRows(2, count)
        return count
    }

    checkLastNum(): void {
        // 값을 그대로 두므로 읽고 확인만 한다
        this.writeLastNum((lastNum) => lastNum)
    }

    raiseLastNum(numColumn: string): void {
        const maxNum = this.findMaxNum(numColumn)
        this.writeLastNum((lastNum) => Math.max(lastNum, maxNum))
    }

    resetLastNum(numColumn: string, referencedNums: readonly number[]): void {
        const maxNum = referencedNums.reduce((max, num) => Math.max(max, num), this.findMaxNum(numColumn))
        this.writeLastNum(() => maxNum)
    }

    /**
     * 이어진 행끼리 묶어 한 번에 지운다. 지우면 아래 행이 올라오므로 아래 묶음부터 지운다.
     * 한 행씩 지우면 행이 많을 때 GAS 실행 시간 제한을 넘을 수 있다.
     */
    private removeRows(
        sheet: GoogleAppsScript.Spreadsheet.Sheet, rowNumbers: readonly number[], onDeleted?: (count: number) => void,
    ): void {
        const sorted = [...new Set(rowNumbers)].sort((a, b) => b - a)
        if (sorted.length === 0) {
            return
        }
        this.keepSpareRow(sheet, sorted.length)
        let count = 1
        sorted.forEach((rowNumber, index) => {
            if (sorted[index + 1] === rowNumber - 1) {
                count += 1
                return
            }
            sheet.deleteRows(rowNumber, count)
            onDeleted?.(count)
            count = 1
        })
    }

    /** 고정되지 않은 행을 모두 지우면 에러가 나므로, 데이터 행 count개를 지우면 헤더만 남는 시트에는 빈 행을 하나 만든다. */
    private keepSpareRow(sheet: GoogleAppsScript.Spreadsheet.Sheet, count: number): void {
        const maxRows = sheet.getMaxRows()
        if (maxRows - 1 <= count) {
            sheet.insertRowsAfter(maxRows, 1)
        }
    }

    /** numColumn의 가장 큰 번호. 번호가 잘못된 행은 빼고, 없으면 0. */
    private findMaxNum(numColumn: string): number {
        return nextReadableNum(this.read(), numColumn, 0) - 1
    }

    /**
     * 바뀌는 행을 감싸는 범위를 열 묶음마다 한 번에 읽고 쓴다.
     * 바꾸지 않는 셀은 값의 종류와 서식, 수식이 그대로 남게 읽은 값을 되돌려 쓴다.
     */
    private writeSpan(sheet: GoogleAppsScript.Spreadsheet.Sheet, headers: readonly string[], changes: ReadonlyMap<number, SheetRecord>): void {
        const rowNumbers = [...changes.keys()]
        const firstRow = Math.min(...rowNumbers)
        const rowCount = Math.max(...rowNumbers) - firstRow + 1
        for (const { column, values } of toCellGroups(headers, Object.assign({}, ...changes.values()))) {
            const columns = headers.slice(column - 1, column - 1 + values.length)
            const range = sheet.getRange(firstRow, column, rowCount, columns.length)
            const current = range.getValues()
            const formulas = range.getFormulas()
            const formats = range.getNumberFormats()
            const cells = current.map((row, y) => row.map((value, x) => {
                const changed = changes.get(firstRow + y)?.[columns[x]]
                if (changed !== undefined) {
                    formats[y][x] = '@'
                    return changed
                }
                if (formulas[y][x] !== '') {
                    return formulas[y][x]
                }
                // 글자는 텍스트 서식이어야 숫자나 날짜로 바뀌지 않는다. 날짜·숫자 셀은 원래 서식을 둔다
                if (typeof value === 'string' && value !== '') {
                    formats[y][x] = '@'
                }
                return value
            }))
            range.setNumberFormats(formats).setValues(cells)
        }
    }

    /** 맨 아래에 여러 행을 열 묶음마다 한 번에 텍스트 서식으로 쓴다. */
    private writeNewRows(sheet: GoogleAppsScript.Spreadsheet.Sheet, headers: readonly string[], records: readonly SheetRecord[]): void {
        const rowNumber = this.prepareNextRow(sheet, records.length)
        for (const { column, values } of toCellGroups(headers, Object.assign({}, ...records))) {
            const columns = headers.slice(column - 1, column - 1 + values.length)
            const cells = records.map((record) => columns.map((header) => record[header] ?? ''))
            sheet.getRange(rowNumber, column, cells.length, columns.length).setNumberFormat('@').setValues(cells)
        }
    }

    /** 새 행을 쓸 첫 행 번호. 시트의 빈 행이 모자라면 늘린다. 행을 모두 지울 수 있도록 아래에 빈 행을 하나 이상 남긴다. */
    private prepareNextRow(sheet: GoogleAppsScript.Spreadsheet.Sheet, count = 1): number {
        const rowNumber = sheet.getLastRow() + 1
        const shortage = rowNumber + count - 1 - sheet.getMaxRows()
        if (shortage >= 0) {
            sheet.insertRowsAfter(sheet.getMaxRows(), shortage + SPARE_ROWS)
        }
        return rowNumber
    }

    /**
     * 번호를 count개 쓴다. 첫 번호를 정하고 마지막 번호를 sequences 탭에 먼저 적은 뒤 첫 번호를 반환한다.
     * 행 저장에 실패해도 번호를 건너뛸 뿐 겹치지 않는다.
     */
    private takeNums(count: number, firstNum: (lastNum: number) => number): number {
        return this.writeLastNum((lastNum) => firstNum(lastNum) + count - 1) - count + 1
    }

    /** sequences 탭에서 이 탭의 last_num을 읽어 next가 정한 값으로 바꾸고, 그 값을 반환한다. 같으면 쓰지 않는다. */
    private writeLastNum(next: (lastNum: number) => number): number {
        const sheet = this.openSheet(SEQUENCE_SHEET)
        const sequences = parseSheetTable(SEQUENCE_SHEET, sheet.getDataRange().getValues(), SEQUENCE_HEADERS)
        const row = sequences.rows.find((candidate) => candidate.record.table.normalize('NFC') === this.sheetName)
        if (!row) {
            throw new ConfigError(`'${SEQUENCE_SHEET}' 탭에 table=${this.sheetName} 행이 없습니다`)
        }
        const lastNum = toNum(row.record.last_num, 'last_num')
        const value = next(lastNum)
        if (value !== lastNum) {
            this.writeRow(sheet, row.rowNumber, sequences.headers, { last_num: String(value) })
        }
        return value
    }

    /** 스크립트 속성에 적힌 정제 스프레드시트에서 탭을 연다. 없으면 에러를 낸다. */
    private openSheet(sheetName: string): GoogleAppsScript.Spreadsheet.Sheet {
        const spreadsheetId = PropertiesService.getScriptProperties().getProperty(CLEANED_DATA_SHEETS)
        if (!spreadsheetId) {
            throw new ConfigError(`스크립트 속성 ${CLEANED_DATA_SHEETS}가 없습니다`)
        }
        const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(sheetName)
        if (!sheet) {
            throw new ConfigError(`정제 스프레드시트에 '${sheetName}' 탭이 없습니다`)
        }
        return sheet
    }

    /** 연 탭의 헤더만 읽는다. 필요한 헤더가 없으면 에러를 낸다. */
    private readHeaders(sheet: GoogleAppsScript.Spreadsheet.Sheet): string[] {
        const values = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()
        return parseSheetTable(this.sheetName, values, this.requiredHeaders).headers
    }

    /** 연 탭의 값을 헤더 이름 기준으로 읽는다. */
    private readTable(sheet: GoogleAppsScript.Spreadsheet.Sheet): SheetTable {
        return parseSheetTable(this.sheetName, sheet.getDataRange().getValues(), this.requiredHeaders)
    }

    /** 값을 텍스트 서식으로 써서 시트가 날짜·숫자로 바꾸지 않게 한다(사번 앞자리 0, 날짜 문자열 보존). */
    private writeRow(sheet: GoogleAppsScript.Spreadsheet.Sheet, rowNumber: number, headers: readonly string[], record: SheetRecord): void {
        for (const { column, values } of toCellGroups(headers, record)) {
            sheet.getRange(rowNumber, column, 1, values.length).setNumberFormat('@').setValues([values])
        }
    }
}

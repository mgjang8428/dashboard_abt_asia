import { nextNum, parseSheetTable, toCellGroups, toNum, type SheetRecord, type SheetTable } from './sheetFormat.ts'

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
    /** 탭 전체를 읽는다. */
    read(): SheetTable
    /** keyColumn 값이 같은 행을 찾아 덮어쓴다. record에 없는 열(사람이 추가한 메모 등)은 그대로 둔다. */
    update(keyColumn: string, record: SheetRecord): void
    /** keyColumn 값이 keys에 있는 행을 시트에서 실제로 지운다. 소프트 삭제하는 데이터에는 쓰지 않는다. */
    delete(keyColumn: string, keys: readonly string[]): void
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
        const inserted = { ...record, [numColumn]: String(this.takeNum(table, numColumn)) }
        this.writeRow(sheet, this.prepareNextRow(sheet), table.headers, inserted)
        return inserted
    }

    read(): SheetTable {
        return this.readTable(this.openSheet(this.sheetName))
    }

    update(keyColumn: string, record: SheetRecord): void {
        const sheet = this.openSheet(this.sheetName)
        const table = this.readTable(sheet)
        const row = table.rows.find((candidate) => candidate.record[keyColumn] === record[keyColumn])
        if (!row) {
            throw new Error(`'${this.sheetName}' 탭에 ${keyColumn}=${record[keyColumn]} 행이 없습니다`)
        }
        this.writeRow(sheet, row.rowNumber, table.headers, record)
    }

    /** 행을 지우면 아래 행이 올라오므로 아래에서부터 지운다. */
    delete(keyColumn: string, keys: readonly string[]): void {
        const sheet = this.openSheet(this.sheetName)
        const rows = this.readTable(sheet).rows.filter(({ record }) => keys.includes(record[keyColumn]))
        rows.reverse().forEach(({ rowNumber }) => sheet.deleteRow(rowNumber))
    }

    /** 새 행을 쓸 행 번호. 시트의 빈 행이 모자라면 늘린다. 행을 모두 지울 수 있도록 아래에 빈 행을 하나 이상 남긴다. */
    private prepareNextRow(sheet: GoogleAppsScript.Spreadsheet.Sheet): number {
        const rowNumber = sheet.getLastRow() + 1
        const maxRows = sheet.getMaxRows()
        if (rowNumber >= maxRows) {
            sheet.insertRowsAfter(maxRows, SPARE_ROWS)
        }
        return rowNumber
    }

    /** 다음 번호를 정하고 sequences 탭에 먼저 적는다. 행 저장에 실패해도 번호를 건너뛸 뿐 겹치지 않는다. */
    private takeNum(table: SheetTable, numColumn: string): number {
        const sheet = this.openSheet(SEQUENCE_SHEET)
        const sequences = parseSheetTable(SEQUENCE_SHEET, sheet.getDataRange().getValues(), SEQUENCE_HEADERS)
        const row = sequences.rows.find((candidate) => candidate.record.table.normalize('NFC') === this.sheetName)
        if (!row) {
            throw new Error(`'${SEQUENCE_SHEET}' 탭에 table=${this.sheetName} 행이 없습니다`)
        }
        const num = nextNum(table, numColumn, toNum(row.record.last_num, 'last_num'))
        this.writeRow(sheet, row.rowNumber, sequences.headers, { last_num: String(num) })
        return num
    }

    /** 스크립트 속성에 적힌 정제 스프레드시트에서 탭을 연다. 없으면 에러를 낸다. */
    private openSheet(sheetName: string): GoogleAppsScript.Spreadsheet.Sheet {
        const spreadsheetId = PropertiesService.getScriptProperties().getProperty(CLEANED_DATA_SHEETS)
        if (!spreadsheetId) {
            throw new Error(`스크립트 속성 ${CLEANED_DATA_SHEETS}가 없습니다`)
        }
        const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(sheetName)
        if (!sheet) {
            throw new Error(`정제 스프레드시트에 '${sheetName}' 탭이 없습니다`)
        }
        return sheet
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

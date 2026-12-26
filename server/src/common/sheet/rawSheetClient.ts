import { ConfigError } from '../errors.ts'
import { cellToString, type SheetRecord, type SheetRow, type SheetTable } from './sheetFormat.ts'

const RAW_DATA_SHEETS = 'RAW_DATA_SHEETS'

/** RAW 날짜 셀을 읽는 기준 시간대. */
const TIME_ZONE = 'Asia/Seoul'

/** 읽을 RAW 탭. 탭 이름은 스크립트 속성에 적고, 속성이 없거나 비어 있으면 기본 이름을 쓴다. */
export interface RawTab {
    sheetNameProperty: string
    defaultSheetName: string
}

/** RAW 스프레드시트의 탭을 헤더 이름 기준으로 읽는다. RAW는 원본이라 쓰기 메서드를 만들지 않는다. */
export interface RawSheetClient {
    /**
     * tab의 속성에 적힌 탭을 읽는다. 속성이 없거나 비어 있으면 tab의 기본 탭을 읽는다.
     * record에는 requiredHeaders의 값만 담는다. 날짜 셀은 `YYYY-MM-DD`(Asia/Seoul)로 바꾼다. 모든 열이 빈 행만 뺀다.
     */
    read(tab: RawTab, requiredHeaders: readonly string[]): SheetTable
}

/** SpreadsheetApp으로 실제 RAW 스프레드시트를 읽는 RawSheetClient. */
export class GoogleRawSheetClient implements RawSheetClient {
    read(tab: RawTab, requiredHeaders: readonly string[]): SheetTable {
        const spreadsheetId = this.getRequiredProperty(RAW_DATA_SHEETS)
        const sheetName = this.getProperty(tab.sheetNameProperty) || tab.defaultSheetName
        const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(sheetName)
        if (!sheet) {
            throw new ConfigError(`RAW 스프레드시트에 '${sheetName}' 탭이 없습니다`)
        }
        const [headerCells = [], ...valueRows]: unknown[][] = sheet.getDataRange().getValues()
        // 한글은 똑같아 보여도 자모가 나뉘어 있을 수 있어(NFD) 완성형으로 맞춘다
        const headers = headerCells.map((cell) => cellToString(cell).normalize('NFC'))
        const missing = requiredHeaders.filter((header) => !headers.includes(header))
        if (missing.length > 0) {
            throw new ConfigError(`'${sheetName}' 탭에 헤더가 없습니다: ${missing.join(', ')}`)
        }
        return { sheetName, headers: [...requiredHeaders], rows: this.toRows(headers, valueRows, requiredHeaders) }
    }

    /** 쓰지 않는 열(민감정보)의 값은 결과에 담지 않는다. */
    private toRows(headers: readonly string[], valueRows: unknown[][], requiredHeaders: readonly string[]): SheetRow[] {
        const columns = requiredHeaders.map((header) => [header, headers.indexOf(header)] as const)
        return valueRows.flatMap((cells, index) => {
            // 고른 열이 모두 비어도 다른 열에 값이 있으면 남긴다. 키가 없는 행을 부르는 쪽이 알 수 있어야 한다
            if (cells.every((cell) => cellToString(cell) === '')) {
                return []
            }
            const record: SheetRecord = Object.fromEntries(columns.map(([header, column]) => [header, this.toText(cells[column])]))
            return [{ rowNumber: index + 2, record }]
        })
    }

    /** 1987~1988년처럼 서머타임이 있던 날짜도 밀리지 않도록, 고정 시차가 아니라 시간대 이름으로 바꾼다. */
    private toText(value: unknown): string {
        if (!(value instanceof Date)) {
            return cellToString(value)
        }
        // en-CA의 날짜 형식은 YYYY-MM-DD
        return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value)
    }

    private getProperty(name: string): string | null {
        return PropertiesService.getScriptProperties().getProperty(name)
    }

    private getRequiredProperty(name: string): string {
        const value = this.getProperty(name)
        if (!value) {
            throw new ConfigError(`스크립트 속성 ${name}가 없습니다`)
        }
        return value
    }
}

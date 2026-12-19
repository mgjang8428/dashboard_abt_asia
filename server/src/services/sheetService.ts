/**
 * 프로토타입용 스프레드시트(피드백, 설계)를 여는 공통 함수.
 *
 * 저장할 스프레드시트는 스크립트 속성 FEEDBACK_SHEET_ID로 정한다. 피드백과 설계는 같은 스프레드시트의 다른 탭에 저장한다.
 * 속성이 없으면 배포한 계정의 드라이브에 "프로토타입 피드백" 스프레드시트를 새로 만들고, 그 ID를 속성에 저장한다.
 */

const SHEET_ID_PROPERTY = 'FEEDBACK_SHEET_ID'

/** 이름이 name인 탭을 연다. 없으면 만들고 1행에 머리글을 넣는다. */
export function getSheet(name: string, headers: readonly string[]): GoogleAppsScript.Spreadsheet.Sheet {
    const properties = PropertiesService.getScriptProperties()
    let spreadsheetId = properties.getProperty(SHEET_ID_PROPERTY)
    if (!spreadsheetId) {
        spreadsheetId = SpreadsheetApp.create('프로토타입 피드백').getId()
        properties.setProperty(SHEET_ID_PROPERTY, spreadsheetId)
    }

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId)
    let sheet = spreadsheet.getSheetByName(name)
    if (!sheet) {
        sheet = spreadsheet.insertSheet(name)
        sheet.appendRow([...headers])
        sheet.setFrozenRows(1)
    }
    return sheet
}

/** 머리글 아래 데이터 전체를 글자로 읽는다. 오래된 것부터. */
export function readRows(sheet: GoogleAppsScript.Spreadsheet.Sheet, columnCount: number): string[][] {
    const lastRow = sheet.getLastRow()
    if (lastRow < 2) return []
    return sheet.getRange(2, 1, lastRow - 1, columnCount).getDisplayValues()
}

/** ID 열(A열)에서 id를 찾아 그 행 번호를 돌려준다. 없으면 -1. */
export function findRow(sheet: GoogleAppsScript.Spreadsheet.Sheet, id: string): number {
    const lastRow = sheet.getLastRow()
    if (lastRow < 2) return -1
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues()
    const index = ids.findIndex(([rowId]) => rowId === id)
    return index < 0 ? -1 : index + 2
}

/** 여러 사람이 동시에 써도 줄이 섞이지 않게 잠근 채로 work를 실행한다. */
export function withLock<T>(work: () => T): T {
    const lock = LockService.getScriptLock()
    lock.waitLock(10_000)
    try {
        return work()
    } finally {
        lock.releaseLock()
    }
}

/** 지금 시각. 예: 2026.12.19 14:32 */
export function now(): string {
    return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy.MM.dd HH:mm')
}

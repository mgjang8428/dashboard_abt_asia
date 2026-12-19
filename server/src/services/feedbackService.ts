/**
 * 프로토타입 피드백을 구글 시트에 저장하고 읽는다.
 *
 * 저장할 스프레드시트는 스크립트 속성 FEEDBACK_SHEET_ID로 정한다.
 * 속성이 없으면 배포한 계정의 드라이브에 "프로토타입 피드백" 스프레드시트를 새로 만들고, 그 ID를 속성에 저장한다.
 */

const SHEET_ID_PROPERTY = 'FEEDBACK_SHEET_ID'
const SHEET_NAME = '피드백'
const HEADERS = ['ID', '일시', '화면', '요소', '요소 위치', '내용', '상태'] as const

export interface Feedback {
    id: string
    createdAt: string
    screen: string
    element: string
    selector: string
    content: string
    status: string
}

/** 새로 받을 때 클라이언트가 보내는 값. id, 일시, 상태는 서버가 채운다. */
export type NewFeedback = Pick<Feedback, 'screen' | 'element' | 'selector' | 'content'>

/** 피드백 시트를 연다. 스프레드시트나 시트가 없으면 만들고 머리글을 넣는다. */
function getSheet(): GoogleAppsScript.Spreadsheet.Sheet {
    const properties = PropertiesService.getScriptProperties()
    let spreadsheetId = properties.getProperty(SHEET_ID_PROPERTY)
    if (!spreadsheetId) {
        spreadsheetId = SpreadsheetApp.create('프로토타입 피드백').getId()
        properties.setProperty(SHEET_ID_PROPERTY, spreadsheetId)
    }

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId)
    let sheet = spreadsheet.getSheetByName(SHEET_NAME)
    if (!sheet) {
        sheet = spreadsheet.insertSheet(SHEET_NAME)
        sheet.appendRow([...HEADERS])
        sheet.setFrozenRows(1)
    }
    return sheet
}

/** 시트의 피드백 전체. 오래된 것부터. */
export function listFeedback(): Feedback[] {
    const sheet = getSheet()
    const lastRow = sheet.getLastRow()
    if (lastRow < 2) return []

    const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getDisplayValues()
    return rows.map(([id, createdAt, screen, element, selector, content, status]) => ({
        id, createdAt, screen, element, selector, content, status,
    }))
}

/** 피드백 한 건을 시트 맨 아래에 추가하고, 저장된 값을 돌려준다. */
export function addFeedback(input: NewFeedback): Feedback {
    const feedback: Feedback = {
        id: Utilities.getUuid(),
        createdAt: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy.MM.dd HH:mm'),
        screen: input.screen,
        element: input.element,
        selector: input.selector,
        content: input.content,
        status: '접수',
    }

    // 여러 사람이 동시에 남겨도 줄이 섞이지 않게 잠근다.
    const lock = LockService.getScriptLock()
    lock.waitLock(10_000)
    try {
        getSheet().appendRow([
            feedback.id, feedback.createdAt, feedback.screen,
            feedback.element, feedback.selector, feedback.content, feedback.status,
        ])
    } finally {
        lock.releaseLock()
    }
    return feedback
}

/** ID가 같은 피드백 줄을 시트에서 지운다. 지웠으면 true, 없으면 false. */
export function deleteFeedback(id: string): boolean {
    const lock = LockService.getScriptLock()
    lock.waitLock(10_000)
    try {
        const sheet = getSheet()
        const lastRow = sheet.getLastRow()
        if (lastRow < 2) return false

        // ID 열(A열)에서 찾는다. 2행부터 데이터.
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues()
        const index = ids.findIndex(([rowId]) => rowId === id)
        if (index < 0) return false
        sheet.deleteRow(index + 2)
        return true
    } finally {
        lock.releaseLock()
    }
}

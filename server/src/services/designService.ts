/** 화면 설계 설명(요청 주신 내용, 반영한 부분, 확인 부탁드릴 점)을 구글 시트의 '설계' 탭에 저장하고 읽는다. */
import { findRow, getSheet, now, readRows, withLock } from './sheetService.ts'

const SHEET_NAME = '설계'
const HEADERS = ['ID', '일시', '종류', '화면', '요소', '요소 위치', '내용'] as const
/** '종류' 열의 위치(1부터). 수정할 때 종류와 내용 칸만 바꾼다. */
const KIND_COLUMN = 3
const CONTENT_COLUMN = 7

/** 설계 항목 종류. */
export const DESIGN_KINDS = ['요청 주신 내용', '반영한 부분', '확인 부탁드릴 점'] as const

export interface DesignNote {
    id: string
    createdAt: string
    /** 종류: DESIGN_KINDS 중 하나 */
    kind: string
    screen: string
    element: string
    selector: string
    content: string
}

/** 새로 받을 때 클라이언트가 보내는 값. id, 일시는 서버가 채운다. */
export type NewDesignNote = Pick<DesignNote, 'kind' | 'screen' | 'element' | 'selector' | 'content'>

const sheet = () => getSheet(SHEET_NAME, HEADERS)

/** 시트의 설계 항목 전체. 오래된 것부터. */
export function listDesignNotes(): DesignNote[] {
    return readRows(sheet(), HEADERS.length).map(([id, createdAt, kind, screen, element, selector, content]) => ({
        id, createdAt, kind, screen, element, selector, content,
    }))
}

/** 설계 항목 한 건을 시트 맨 아래에 추가하고, 저장된 값을 돌려준다. */
export function addDesignNote(input: NewDesignNote): DesignNote {
    const note: DesignNote = { ...input, id: Utilities.getUuid(), createdAt: now() }
    withLock(() =>
        sheet().appendRow([note.id, note.createdAt, note.kind, note.screen, note.element, note.selector, note.content]),
    )
    return note
}

/** 설계 항목의 종류와 내용을 고친다. 고쳤으면 true, 없으면 false. */
export function updateDesignNote(id: string, kind: string, content: string): boolean {
    return withLock(() => {
        const s = sheet()
        const row = findRow(s, id)
        if (row < 0) return false
        s.getRange(row, KIND_COLUMN).setValue(kind)
        s.getRange(row, CONTENT_COLUMN).setValue(content)
        return true
    })
}

/** ID가 같은 설계 항목 줄을 시트에서 지운다. 지웠으면 true, 없으면 false. */
export function deleteDesignNote(id: string): boolean {
    return withLock(() => {
        const s = sheet()
        const row = findRow(s, id)
        if (row < 0) return false
        s.deleteRow(row)
        return true
    })
}

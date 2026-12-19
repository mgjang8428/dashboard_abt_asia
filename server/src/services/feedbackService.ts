/** 프로토타입 피드백을 구글 시트의 '피드백' 탭에 저장하고 읽는다. */
import { findRow, getSheet, now, readRows, withLock } from './sheetService.ts'

const SHEET_NAME = '피드백'
const HEADERS = ['ID', '일시', '작성자', '화면', '요소', '요소 위치', '내용', '상태'] as const

/** 상태 칸에 들어갈 수 있는 값. 새로 받으면 '접수', 확인하면 '확인', 확인을 취소하면 다시 '접수'. */
export const STATUSES = ['접수', '확인'] as const
const STATUS_COLUMN = HEADERS.indexOf('상태') + 1

/** 팀원 이름. 팀원이 남기면 작성자 칸에 이름이 들어간다. */
export const TEAM_MEMBERS = ['박준현', '장민관', '윤영식', '김지원'] as const

/** 작성자 칸에 들어갈 수 있는 값: PM 또는 팀원 이름. */
export const WRITERS = ['PM', ...TEAM_MEMBERS] as const

export interface Feedback {
    id: string
    createdAt: string
    /** 작성자: PM 또는 팀원 이름 */
    writer: string
    screen: string
    element: string
    selector: string
    content: string
    status: string
}

/** 새로 받을 때 클라이언트가 보내는 값. id, 일시, 상태는 서버가 채운다. */
export type NewFeedback = Pick<Feedback, 'writer' | 'screen' | 'element' | 'selector' | 'content'>

const sheet = () => getSheet(SHEET_NAME, HEADERS)

/** 시트의 피드백 전체. 오래된 것부터. */
export function listFeedback(): Feedback[] {
    return readRows(sheet(), HEADERS.length).map(([id, createdAt, writer, screen, element, selector, content, status]) => ({
        id, createdAt, writer, screen, element, selector, content, status,
    }))
}

/** 피드백 한 건을 시트 맨 아래에 추가하고, 저장된 값을 돌려준다. */
export function addFeedback(input: NewFeedback): Feedback {
    const feedback: Feedback = { ...input, id: Utilities.getUuid(), createdAt: now(), status: '접수' }
    withLock(() =>
        sheet().appendRow([
            feedback.id, feedback.createdAt, feedback.writer, feedback.screen,
            feedback.element, feedback.selector, feedback.content, feedback.status,
        ]),
    )
    return feedback
}

/** ID가 같은 피드백의 상태 칸을 바꾼다. 바꿨으면 true, 없으면 false. */
export function updateFeedbackStatus(id: string, status: string): boolean {
    return withLock(() => {
        const s = sheet()
        const row = findRow(s, id)
        if (row < 0) return false
        s.getRange(row, STATUS_COLUMN).setValue(status)
        return true
    })
}

/** ID가 같은 피드백 줄을 시트에서 지운다. 지웠으면 true, 없으면 false. */
export function deleteFeedback(id: string): boolean {
    return withLock(() => {
        const s = sheet()
        const row = findRow(s, id)
        if (row < 0) return false
        s.deleteRow(row)
        return true
    })
}

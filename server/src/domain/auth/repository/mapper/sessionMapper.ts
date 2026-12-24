import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Session } from '../../entity/session.ts'

/** 엔티티의 값 이름 → `로그인_세션` 탭의 열 이름. */
export const SESSION_COLUMNS = {
    session_id: '세션_id',
    account_id: '계정_id',
    session_key: '세션키',
    token_hash: '토큰해시',
    previous_hash: '이전해시',
    rotated_at: '순환시각',
    created_at: '생성시각',
    expires_at: '만료시각',
} as const satisfies Record<keyof Fields<Session>, string>

export const SESSION_HEADERS = Object.values(SESSION_COLUMNS)

export class SessionMapper {
    /** 시트 행을 세션으로 바꾼다. */
    toEntity(record: SheetRecord): Session {
        return new Session({
            session_id: toNum(record[SESSION_COLUMNS.session_id], SESSION_COLUMNS.session_id),
            account_id: toNum(record[SESSION_COLUMNS.account_id], SESSION_COLUMNS.account_id),
            session_key: record[SESSION_COLUMNS.session_key],
            token_hash: record[SESSION_COLUMNS.token_hash],
            previous_hash: record[SESSION_COLUMNS.previous_hash],
            rotated_at: record[SESSION_COLUMNS.rotated_at],
            created_at: record[SESSION_COLUMNS.created_at],
            expires_at: record[SESSION_COLUMNS.expires_at],
        })
    }

    /** 세션을 시트 행으로 바꾼다. 새 세션은 번호를 비워 둔다. */
    toRecord(session: Session): SheetRecord {
        return {
            [SESSION_COLUMNS.session_id]: session.session_id === null ? '' : String(session.session_id),
            [SESSION_COLUMNS.account_id]: String(session.account_id),
            [SESSION_COLUMNS.session_key]: session.session_key,
            [SESSION_COLUMNS.token_hash]: session.token_hash,
            [SESSION_COLUMNS.previous_hash]: session.previous_hash,
            [SESSION_COLUMNS.rotated_at]: session.rotated_at,
            [SESSION_COLUMNS.created_at]: session.created_at,
            [SESSION_COLUMNS.expires_at]: session.expires_at,
        }
    }
}

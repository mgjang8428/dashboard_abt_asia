import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Session } from '../../entity/session.ts'

export const SESSION_HEADERS = [
    'session_num',
    'account_num',
    'session_key',
    'token_hash',
    'previous_hash',
    'rotated_at',
    'created_at',
    'expires_at',
] as const

export class SessionMapper {
    /** 시트 행을 세션으로 바꾼다. */
    toEntity(record: SheetRecord): Session {
        return new Session({
            session_num: toNum(record.session_num, 'session_num'),
            account_num: toNum(record.account_num, 'account_num'),
            session_key: record.session_key,
            token_hash: record.token_hash,
            previous_hash: record.previous_hash,
            rotated_at: record.rotated_at,
            created_at: record.created_at,
            expires_at: record.expires_at,
        })
    }

    /** 세션을 시트 행으로 바꾼다. 새 세션은 session_num을 비워 둔다. */
    toRecord(session: Session): SheetRecord {
        return {
            session_num: session.session_num === null ? '' : String(session.session_num),
            account_num: String(session.account_num),
            session_key: session.session_key,
            token_hash: session.token_hash,
            previous_hash: session.previous_hash,
            rotated_at: session.rotated_at,
            created_at: session.created_at,
            expires_at: session.expires_at,
        }
    }
}

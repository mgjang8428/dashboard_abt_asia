import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Session } from '../entity/session.ts'
import { SESSION_COLUMNS, type SessionMapper } from './mapper/sessionMapper.ts'

export interface SessionRepositoryDeps {
    sessionSheet: SheetClient
    sessionMapper: SessionMapper
}

/** 세션을 `로그인_세션` 탭에 저장한다. 업무 데이터가 아니라서 소프트 삭제하지 않고 행을 지운다. */
export class SessionRepository {
    private readonly sessionSheet: SheetClient
    private readonly sessionMapper: SessionMapper

    constructor({ sessionSheet, sessionMapper }: SessionRepositoryDeps) {
        this.sessionSheet = sessionSheet
        this.sessionMapper = sessionMapper
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(session: Session): Session {
        return this.sessionMapper.toEntity(this.sessionSheet.insert(SESSION_COLUMNS.session_id, this.sessionMapper.toRecord(session)))
    }

    /** 세션 키의 해시로 찾는다. 없으면 null. 만료된 세션도 찾는다. */
    findByKey(sessionKey: string): Session | null {
        return this.findAll().find((session) => session.session_key === sessionKey) ?? null
    }

    /** 번호가 같은 행을 덮어쓴다. */
    update(session: Session): void {
        this.sessionSheet.update(SESSION_COLUMNS.session_id, this.sessionMapper.toRecord(session))
    }

    /** 세션을 지운다. 이미 없으면 아무것도 하지 않는다. */
    delete(sessionId: number): void {
        this.sessionSheet.delete(SESSION_COLUMNS.session_id, [String(sessionId)])
    }

    /** 만료된 세션을 모두 지운다. */
    deleteExpired(now: Date): void {
        const expired = this.findAll().filter((session) => session.isExpired(now))
        if (expired.length > 0) {
            this.sessionSheet.delete(SESSION_COLUMNS.session_id, expired.map((session) => String(session.session_id)))
        }
    }

    private findAll(): Session[] {
        return this.sessionSheet.read().rows.map((row) => this.sessionMapper.toEntity(row.record))
    }
}

import type { SyncName } from '../../../common/errors.ts'
import type { Fields } from '../../../common/fields.ts'

/** GAS 실행 시간 제한. 이 시간이 지나도록 끝나지 않은 실행은 중단된 것이다. */
const INTERRUPTED_AFTER_MS = 6 * 60 * 1000

/** 저장하는 실행의 결과. */
export type SyncResult = 'RUNNING' | 'SUCCESS' | 'FAILED'

/** 실행이 반영한 수. */
export type SyncCounts = Pick<SyncRun, 'inserted' | 'updated' | 'deleted' | 'restored' | 'skipped' | 'duplicated'>

/** 동기화 한 번. */
export class SyncRun {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly run_id: number | null
    readonly sync: SyncName
    result: SyncResult
    inserted: number
    updated: number
    deleted: number
    restored: number
    skipped: number
    duplicated: number
    /** 실패한 이유. 성공이면 빈 문자열. */
    message: string
    readonly started_at: string
    /** 끝나지 않았으면 빈 문자열. */
    finished_at: string

    constructor(fields: Fields<SyncRun>) {
        this.run_id = fields.run_id
        this.sync = fields.sync
        this.result = fields.result
        this.inserted = fields.inserted
        this.updated = fields.updated
        this.deleted = fields.deleted
        this.restored = fields.restored
        this.skipped = fields.skipped
        this.duplicated = fields.duplicated
        this.message = fields.message
        this.started_at = fields.started_at
        this.finished_at = fields.finished_at
    }

    /** 시작하는 실행을 만든다. */
    static create(sync: SyncName, at: string): SyncRun {
        return new SyncRun({
            run_id: null, sync, result: 'RUNNING', inserted: 0, updated: 0, deleted: 0, restored: 0, skipped: 0, duplicated: 0,
            message: '', started_at: at, finished_at: '',
        })
    }

    /** 결과와 건수, 끝난 시각을 적는다. */
    finish(result: Exclude<SyncResult, 'RUNNING'>, counts: SyncCounts, message: string, at: string): void {
        this.result = result
        this.inserted = counts.inserted
        this.updated = counts.updated
        this.deleted = counts.deleted
        this.restored = counts.restored
        this.skipped = counts.skipped
        this.duplicated = counts.duplicated
        this.message = message
        this.finished_at = at
    }

    /** 끝났다는 기록 없이 시작한 지 6분이 지났는지 확인한다. */
    isInterrupted(now: Date): boolean {
        return this.result === 'RUNNING' && now.getTime() - Date.parse(this.started_at) >= INTERRUPTED_AFTER_MS
    }
}

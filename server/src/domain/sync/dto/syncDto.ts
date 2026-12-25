import type { SyncName } from '../../../common/errors.ts'
import type { SyncLog } from '../entity/syncLog.ts'
import type { SyncResult, SyncRun } from '../entity/syncRun.ts'

/** 동기화 한 번이 반영한 수. 앞의 넷은 직원 수(한 명은 한 번만), 뒤의 둘은 인사 명부의 행 수다. */
export interface SyncCountResult {
    inserted: number
    updated: number
    deleted: number
    restored: number
    /** 문제가 있어 반영하지 않은 행 수. */
    skipped: number
    /** 정상적으로 제외한 중복 사번 행 수. */
    duplicated: number
}

/** 끝난 실행에 적을 값. */
export interface FinishSyncCommand extends SyncCountResult {
    run_id: number
    result: Exclude<SyncResult, 'RUNNING'>
    /** 실패한 이유. 성공이면 빈 문자열. */
    message: string
    /** 실행 중에 남긴 로그. 남긴 순서대로 담는다. */
    logs: SyncLogResult[]
}

/** 실행 한 건. */
export interface SyncRunResult extends SyncCountResult {
    run_id: number
    sync: SyncName
    /** INTERRUPTED는 끝났다는 기록 없이 6분이 지난 실행이다. */
    result: SyncResult | 'INTERRUPTED'
    message: string
    started_at: string
    /** 끝나지 않았으면 빈 문자열. */
    finished_at: string
}

/** 실행 중에 남긴 로그 한 줄. */
export interface SyncLogResult {
    level: 'INFO' | 'WARN' | 'ERROR'
    /** 사번. 행과 상관없으면 빈 문자열. */
    key: string
    message: string
    created_at: string
}

/** 초기화로 시트에서 실제로 지운 행 수. */
export interface EmployeeResetResult {
    employees: number
    accounts: number
}

/** 직원 동기화의 현황. */
export interface EmployeeSyncStatusResult {
    /** 인사 명부를 읽지 못하면 count는 null이고 message에 이유를 담는다. 읽었으면 message는 null이다. */
    raw: { count: number | null, message: string | null }
    cleaned: { count: number }
    /** 성공한 적이 없으면 null. */
    last_success_at: string | null
    /** 실행한 적이 없으면 null. */
    last_run: SyncRunResult | null
}

export function toSyncRunResult(run: SyncRun, now: Date): SyncRunResult {
    return {
        run_id: run.run_id!,
        sync: run.sync,
        result: run.isInterrupted(now) ? 'INTERRUPTED' : run.result,
        inserted: run.inserted,
        updated: run.updated,
        deleted: run.deleted,
        restored: run.restored,
        skipped: run.skipped,
        duplicated: run.duplicated,
        message: run.message,
        started_at: run.started_at,
        finished_at: run.finished_at,
    }
}

export function toSyncLogResult({ level, key, message, created_at }: SyncLog): SyncLogResult {
    return { level, key, message, created_at }
}

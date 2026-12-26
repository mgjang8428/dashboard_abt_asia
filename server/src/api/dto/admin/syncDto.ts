import { DomainError, type SyncName } from '../../../common/errors.ts'
import type { EmployeeResetPreviewResult, EmployeeResetResult, EmployeeSyncStatusResult, SyncLogResult, SyncRunResult } from '../../../domain/sync/dto/syncDto.ts'
import type { ApiRequest } from '../../types.ts'

export type SyncRunResponse = SyncRunResult

export type SyncLogResponse = SyncLogResult

export type SyncResetResponse = EmployeeResetResult

export type SyncResetPreviewResponse = EmployeeResetPreviewResult

export interface SyncStatusResponse {
    raw: {
        count: number | null
        row_count: number | null
        duplicate_count: number | null
        no_employee_no_count: number | null
        skipped_count: number | null
        message: string | null
    }
    cleaned: { count: number }
    pending: EmployeeSyncStatusResult['pending']
    last_success_at: string | null
    last_run: SyncRunResponse | null
}

/** 실행하거나 초기화할 동기화. 지금은 `employee`뿐이다. */
export function parseStartSyncRequest({ data }: ApiRequest): SyncName {
    if ((data as { sync?: unknown } | null | undefined)?.sync !== 'employee') {
        throw new DomainError('sync이(가) 올바르지 않습니다')
    }
    return 'employee'
}

/** 초기화로 지워질 수를 볼 동기화. 지금은 `employee`뿐이다. */
export function parseSyncResetPreviewRequest({ params }: ApiRequest): SyncName {
    if ((params as { sync?: unknown } | null | undefined)?.sync !== 'employee') {
        throw new DomainError('sync이(가) 올바르지 않습니다')
    }
    return 'employee'
}

/** 로그를 볼 실행 번호. */
export function parseSyncLogRequest({ params }: ApiRequest): number {
    const runId: unknown = params?.run_id
    if (typeof runId !== 'string' || !/^[1-9]\d{0,8}$/.test(runId)) {
        throw new DomainError('run_id이(가) 올바르지 않습니다')
    }
    return Number(runId)
}

export function toSyncRunResponse(run: SyncRunResult): SyncRunResponse {
    const { run_id, sync, result, inserted, updated, deleted, restored, skipped, duplicated, message, started_at, finished_at } = run
    return { run_id, sync, result, inserted, updated, deleted, restored, skipped, duplicated, message, started_at, finished_at }
}

export function toSyncLogResponse({ level, key, message, created_at }: SyncLogResult): SyncLogResponse {
    return { level, key, message, created_at }
}

export function toSyncResetResponse({ employees, accounts, invitations }: EmployeeResetResult): SyncResetResponse {
    return { employees, accounts, invitations }
}

export function toSyncResetPreviewResponse({ invitations }: EmployeeResetPreviewResult): SyncResetPreviewResponse {
    return { invitations }
}

export function toSyncStatusResponse({ raw, cleaned, pending, last_success_at, last_run }: EmployeeSyncStatusResult): SyncStatusResponse {
    const { count, row_count, duplicate_count, no_employee_no_count, skipped_count, message } = raw
    return {
        raw: { count, row_count, duplicate_count, no_employee_no_count, skipped_count, message },
        cleaned: { count: cleaned.count },
        pending: pending && {
            inserted: pending.inserted, updated: pending.updated, deleted: pending.deleted, restored: pending.restored,
        },
        last_success_at,
        last_run: last_run && toSyncRunResponse(last_run),
    }
}

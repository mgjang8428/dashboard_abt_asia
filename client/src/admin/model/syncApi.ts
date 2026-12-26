import { api } from '../../api/api.ts'

/** INTERRUPTED는 끝났다는 기록 없이 시간이 지난 실행이다. */
export type SyncResult = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'INTERRUPTED'

/** 동기화 실행 한 건. */
export interface SyncRun {
  run_id: number
  sync: 'employee'
  result: SyncResult
  inserted: number
  updated: number
  deleted: number
  restored: number
  skipped: number
  duplicated: number
  /** 실패한 이유. 성공이면 빈 문자열. */
  message: string
  started_at: string
  /** 끝나지 않았으면 빈 문자열. */
  finished_at: string
}

export type SyncLogLevel = 'INFO' | 'WARN' | 'ERROR'

export interface SyncLog {
  level: SyncLogLevel
  /** 사번. 행과 상관없으면 빈 문자열. */
  key: string
  message: string
  created_at: string
}

export interface SyncStatus {
  /** 명부를 읽지 못하면 다섯 수는 모두 null이고 message에 이유가 온다. */
  raw: {
    count: number | null
    /** 명부의 전체 행 수. count + duplicate_count + no_employee_no_count + skipped_count와 같다. */
    row_count: number | null
    /** 같은 사번이라 세지 않은 행 수. */
    duplicate_count: number | null
    /** 사번이 없어 세지 않은 행 수. */
    no_employee_no_count: number | null
    /** 건너뛰어 정제 시트에 없게 될 행 수. */
    skipped_count: number | null
    message: string | null
  }
  cleaned: { count: number }
  /** 지금 동기화하면 바뀔 직원 수. 명부를 읽지 못하면 null. */
  pending: Pick<SyncRun, 'inserted' | 'updated' | 'deleted' | 'restored'> | null
  /** 성공한 적이 없으면 null. */
  last_success_at: string | null
  /** 실행한 적이 없으면 null. */
  last_run: SyncRun | null
}

/** 초기화로 지운 행 수. */
export interface SyncResetResult {
  employees: number
  accounts: number
  invitations: number
}

/** 지금 초기화하면 지워질 것. */
export interface SyncResetPreview {
  /** 면접관 초대 행 수. 취소한 초대도 센다. */
  invitations: number
}

/** 직원 데이터를 동기화하고, 끝난 실행을 받는다. 실패한 실행도 result가 FAILED인 응답으로 온다. */
export async function startEmployeeSync(): Promise<SyncRun> {
  return (await api.post<SyncRun>('/admin/syncs', { sync: 'employee' })).data
}

/** 최근 실행을 최신순으로 받는다. */
export async function getSyncRuns(): Promise<SyncRun[]> {
  return (await api.get<SyncRun[]>('/admin/syncs')).data
}

/** 한 실행의 로그를 남긴 순서로 받는다. */
export async function getSyncLogs(runId: number): Promise<SyncLog[]> {
  return (await api.get<SyncLog[]>('/admin/syncs/logs', { run_id: String(runId) })).data
}

export async function getSyncStatus(): Promise<SyncStatus> {
  return (await api.get<SyncStatus>('/admin/syncs/status')).data
}

/** 초기화하기 전에 지워질 수를 받는다. 지우지 않는다. */
export async function getSyncResetPreview(): Promise<SyncResetPreview> {
  return (await api.get<SyncResetPreview>('/admin/syncs/reset', { sync: 'employee' })).data
}

/** 동기화 초기화. 사번이 있는 직원과 그 계정, 남는 직원이 받은 것이 아닌 면접관 초대를 시트에서 실제로 지운다. */
export async function resetEmployeeSync(): Promise<SyncResetResult> {
  return (await api.post<SyncResetResult>('/admin/syncs/reset', { sync: 'employee' })).data
}

import type { SyncRun, SyncStatus } from '../../../src/model/admin/syncApi.ts'

export const syncRun = (overrides: Partial<SyncRun> = {}): SyncRun => ({
  run_id: 1,
  sync: 'employee',
  result: 'SUCCESS',
  inserted: 3,
  updated: 1,
  deleted: 0,
  restored: 0,
  skipped: 2,
  duplicated: 1,
  message: '',
  started_at: '2026-12-25T10:00:00+09:00',
  finished_at: '2026-12-25T10:01:05+09:00',
  ...overrides,
})

/** 명부를 읽지 못했을 때의 RAW 현황. */
export const unreadableRaw = (message: string): SyncStatus['raw'] => ({
  count: null,
  row_count: null,
  duplicate_count: null,
  no_employee_no_count: null,
  skipped_count: null,
  message,
})

export const syncStatus = (overrides: Partial<SyncStatus> = {}): SyncStatus => ({
  raw: { count: 10, row_count: 10, duplicate_count: 0, no_employee_no_count: 0, skipped_count: 0, message: null },
  cleaned: { count: 10 },
  pending: { inserted: 0, updated: 0, deleted: 0, restored: 0 },
  last_success_at: '2026-12-25T10:01:05+09:00',
  last_run: syncRun(),
  ...overrides,
})

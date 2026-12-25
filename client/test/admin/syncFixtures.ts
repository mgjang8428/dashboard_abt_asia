import type { SyncRun, SyncStatus } from '../../src/admin/model/syncApi.ts'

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

export const syncStatus = (overrides: Partial<SyncStatus> = {}): SyncStatus => ({
  raw: { count: 10, message: null },
  cleaned: { count: 10 },
  last_success_at: '2026-12-25T10:01:05+09:00',
  last_run: syncRun(),
  ...overrides,
})

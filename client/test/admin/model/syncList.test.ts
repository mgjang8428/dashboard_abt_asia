import { describe, expect, it } from 'vitest'
import { filterSyncLogs, formatDuration, isCountMismatch } from '../../../src/admin/model/syncList.ts'
import type { SyncLog } from '../../../src/admin/model/syncApi.ts'
import { syncRun, syncStatus } from '../syncFixtures.ts'

describe('syncList', () => {
  it('걸린 시간을 보여주고, 끝나지 않았으면 -이다', () => {
    expect(formatDuration(syncRun())).toBe('1분 5초')
    expect(formatDuration(syncRun({ finished_at: '2026-12-25T10:00:09+09:00' }))).toBe('9초')
    expect(formatDuration(syncRun({ finished_at: '' }))).toBe('-')
  })

  it('실행한 적이 있고 두 직원 수가 다를 때만 다르다고 본다. RAW를 읽지 못하면 비교하지 않는다', () => {
    expect(isCountMismatch(syncStatus())).toBe(false)
    expect(isCountMismatch(syncStatus({ cleaned: { count: 8 } }))).toBe(true)
    expect(isCountMismatch(syncStatus({ raw: { count: null, message: '이유' } }))).toBe(false)
    expect(isCountMismatch(syncStatus({ cleaned: { count: 8 }, last_run: null }))).toBe(false)
  })

  it('로그를 레벨별로 고른다', () => {
    const logs: SyncLog[] = [
      { level: 'INFO', key: '001', message: '추가', created_at: '' },
      { level: 'WARN', key: '', message: '건너뜀', created_at: '' },
    ]

    expect(filterSyncLogs(logs, null)).toEqual(logs)
    expect(filterSyncLogs(logs, 'WARN')).toEqual([logs[1]])
    expect(filterSyncLogs(logs, 'ERROR')).toEqual([])
  })
})

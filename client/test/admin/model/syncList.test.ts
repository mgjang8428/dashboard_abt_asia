import { describe, expect, it } from 'vitest'
import { describeExcludedRows, filterSyncLogs, formatDuration, isCountMismatch } from '../../../src/admin/model/syncList.ts'
import type { SyncLog } from '../../../src/admin/model/syncApi.ts'
import { syncRun, syncStatus, unreadableRaw } from '../syncFixtures.ts'

describe('syncList', () => {
  it('걸린 시간을 보여주고, 끝나지 않았으면 -이다', () => {
    expect(formatDuration(syncRun())).toBe('1분 5초')
    expect(formatDuration(syncRun({ finished_at: '2026-12-25T10:00:09+09:00' }))).toBe('9초')
    expect(formatDuration(syncRun({ finished_at: '' }))).toBe('-')
  })

  it('실행한 적이 있고 두 직원 수가 다를 때만 다르다고 본다. RAW를 읽지 못하면 비교하지 않는다', () => {
    expect(isCountMismatch(syncStatus())).toBe(false)
    expect(isCountMismatch(syncStatus({ cleaned: { count: 8 } }))).toBe(true)
    expect(isCountMismatch(syncStatus({ raw: unreadableRaw('이유') }))).toBe(false)
    expect(isCountMismatch(syncStatus({ cleaned: { count: 8 }, last_run: null }))).toBe(false)
  })

  it.each([
    [115, 113, 2, 0, ['전체: 115행', '중복 제외: 2건']],
    [114, 113, 0, 1, ['전체: 114행', '사번 없음: 1건']],
    [116, 113, 2, 1, ['전체: 116행', '중복 제외: 2건', '사번 없음: 1건']],
    [113, 113, 0, 0, []],
  ])('명부 %i행의 제외한 행을 설명한다', (row_count, count, duplicate_count, no_employee_no_count, expected) => {
    const raw = { count, row_count, duplicate_count, no_employee_no_count, message: null }

    expect(describeExcludedRows(raw)).toEqual(expected)
  })

  it('RAW를 읽지 못하면 제외한 행을 설명하지 않는다', () => {
    expect(describeExcludedRows(unreadableRaw('이유'))).toEqual([])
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

import { describe, expect, it } from 'vitest'
import { describeExcludedRows, describePending, filterSyncLogs, formatDuration } from '../../../src/admin/model/syncList.ts'
import type { SyncLog } from '../../../src/admin/model/syncApi.ts'
import { syncRun, unreadableRaw } from '../syncFixtures.ts'

describe('syncList', () => {
  it('걸린 시간을 보여주고, 끝나지 않았으면 -이다', () => {
    expect(formatDuration(syncRun())).toBe('1분 5초')
    expect(formatDuration(syncRun({ finished_at: '2026-12-25T10:00:09+09:00' }))).toBe('9초')
    expect(formatDuration(syncRun({ finished_at: '' }))).toBe('-')
  })

  it.each([
    [{ inserted: 1, updated: 2, deleted: 0, restored: 0 }, '추가 1명, 수정 2명'],
    [{ inserted: 0, updated: 0, deleted: 3, restored: 4 }, '삭제 3명, 복구 4명'],
    [{ inserted: 1, updated: 2, deleted: 3, restored: 4 }, '추가 1명, 수정 2명, 삭제 3명, 복구 4명'],
  ])('바뀔 직원이 있으면 0인 항목을 빼고 알린다 (%o)', (pending, changes) => {
    expect(describePending(pending)).toEqual({
      differs: true,
      message: `두 시트의 내용이 다릅니다. 동기화하면 ${changes}이 반영됩니다`,
    })
  })

  it('바뀔 직원이 없으면 없다고 알리고, 비교하지 못했으면 알리지 않는다', () => {
    expect(describePending({ inserted: 0, updated: 0, deleted: 0, restored: 0 })).toEqual({
      differs: false,
      message: '동기화할 내용이 없습니다',
    })
    expect(describePending(null)).toBeNull()
  })

  it.each([
    [115, 113, 2, 0, 0, ['전체: 115행', '중복 제외: 2건']],
    [114, 113, 0, 1, 0, ['전체: 114행', '사번 없음: 1건']],
    [114, 113, 0, 0, 1, ['전체: 114행', '건너뜀: 1건']],
    [117, 113, 2, 1, 1, ['전체: 117행', '중복 제외: 2건', '사번 없음: 1건', '건너뜀: 1건']],
    [113, 113, 0, 0, 0, []],
  ])('명부 %i행의 제외한 행을 설명한다', (row_count, count, duplicate_count, no_employee_no_count, skipped_count, expected) => {
    const raw = { count, row_count, duplicate_count, no_employee_no_count, skipped_count, message: null }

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

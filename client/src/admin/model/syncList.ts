import type { SyncLog, SyncLogLevel, SyncResult, SyncRun, SyncStatus } from './syncApi.ts'

/** 낮은 레벨부터. 화면의 버튼 순서이기도 하다. */
export const SYNC_LOG_LEVELS: SyncLogLevel[] = ['INFO', 'WARN', 'ERROR']

export const SYNC_RESULT_LABELS: Record<SyncResult, string> = {
  SUCCESS: '성공',
  FAILED: '실패',
  RUNNING: '진행 중',
  INTERRUPTED: '중단됨',
}

/** 건수의 이름. 화면에 보여주는 순서다. */
export const SYNC_COUNTS = [
  { key: 'inserted', label: '추가' },
  { key: 'updated', label: '수정' },
  { key: 'deleted', label: '삭제' },
  { key: 'restored', label: '복구' },
  { key: 'skipped', label: '건너뜀' },
  { key: 'duplicated', label: '중복' },
] as const

/** 건수가 정해진 실행인지. 진행 중이거나 중단된 실행은 건수를 알 수 없다. */
export function hasCounts({ result }: SyncRun): boolean {
  return result === 'SUCCESS' || result === 'FAILED'
}

/** `2026-12-25T10:00:00+09:00`을 `2026-12-25 10:00:00`으로 보여준다. */
export function formatSyncTime(value: string): string {
  return value.slice(0, 19).replace('T', ' ')
}

/** 로그의 시각. 날짜는 실행의 시작 시각에 있으므로 시간만 보여준다. */
export function formatLogTime(value: string): string {
  return value.slice(11, 19)
}

/** 걸린 시간. 끝나지 않았으면 `-`. */
export function formatDuration({ started_at, finished_at }: SyncRun): string {
  if (finished_at === '') return '-'
  const seconds = Math.round((Date.parse(finished_at) - Date.parse(started_at)) / 1000)
  return seconds < 60 ? `${seconds}초` : `${Math.floor(seconds / 60)}분 ${seconds % 60}초`
}

/** 초기화를 실행하려면 입력해야 하는 말. */
export const RESET_CONFIRM_WORD = '초기화'

/** 입력한 말이 정확한지. 앞뒤 공백도 허용하지 않는다. */
export function isResetConfirmed(input: string): boolean {
  return input === RESET_CONFIRM_WORD
}

/** 초기화하면 지워질 면접관 초대 수를 확인한 상태. reason은 서버가 알려준 실패 이유이고, 없으면 null. */
export type InvitationCount =
  | { state: 'loading' }
  | { state: 'ready'; count: number }
  | { state: 'error'; reason: string | null }

/** 초기화 경고 창에 보여줄 면접관 초대 안내. */
export function describeInvitationCount(invitations: InvitationCount): string {
  switch (invitations.state) {
    case 'loading':
      return '면접관 초대 건수를 확인하는 중입니다'
    case 'ready':
      return invitations.count === 0
        ? '지워지는 면접관 초대는 없습니다'
        : `면접관 초대 ${invitations.count}건이 지워집니다(취소한 초대 포함). 다시 초대해야 합니다`
    case 'error':
      return invitations.reason ?? '면접관 초대 건수를 확인하지 못했습니다. 초대도 함께 지워집니다'
  }
}

/** 지금 동기화하면 반영될 내용. differs는 두 시트의 내용이 다른지다. */
export interface PendingNotice {
  differs: boolean
  message: string
}

/** 동기화하면 바뀔 직원 수의 안내. RAW를 읽지 못해 비교하지 못했으면 null. */
export function describePending(pending: SyncStatus['pending']): PendingNotice | null {
  if (pending === null) return null
  const counts: Partial<Record<(typeof SYNC_COUNTS)[number]['key'], number>> = pending
  const changes = SYNC_COUNTS.flatMap(({ key, label }) => (counts[key] ? [`${label} ${counts[key]}명`] : []))
  return changes.length === 0
    ? { differs: false, message: '동기화할 내용이 없습니다' }
    : { differs: true, message: `두 시트의 내용이 다릅니다. 동기화하면 ${changes.join(', ')}이 반영됩니다` }
}

/** 명부의 행 수와 직원 수가 다른 이유를 한 줄씩. 제외한 행이 없거나 RAW를 읽지 못했으면 빈 배열. */
export function describeExcludedRows({
  row_count,
  duplicate_count,
  no_employee_no_count,
  skipped_count,
}: SyncStatus['raw']): string[] {
  const reasons = [
    ...(duplicate_count ? [`중복 제외: ${duplicate_count}건`] : []),
    ...(no_employee_no_count ? [`사번 없음: ${no_employee_no_count}건`] : []),
    ...(skipped_count ? [`건너뜀: ${skipped_count}건`] : []),
  ]
  return reasons.length === 0 ? [] : [`전체: ${row_count}행`, ...reasons]
}

/** level이 null이면 모든 로그. */
export function filterSyncLogs(logs: SyncLog[], level: SyncLogLevel | null): SyncLog[] {
  return level === null ? logs : logs.filter((log) => log.level === level)
}

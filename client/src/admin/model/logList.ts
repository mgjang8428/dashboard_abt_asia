import { LOG_LEVELS, type LogPage } from './logApi.ts'

/** 그날 전체의 로그 수. */
export function sumCounts(counts: LogPage['counts']): number {
  return LOG_LEVELS.reduce((total, level) => total + counts[level], 0)
}

/** 전체 삭제 전에 보여줄 경고. dates는 최신순이고 비어 있지 않다. */
export function deleteAllMessage(dates: string[]): string {
  const range =
    dates.length === 1
      ? `${dates[0]} 하루 치`
      : `${dates[dates.length - 1]}부터 ${dates[0]}까지 ${dates.length}일 치`
  return `${range} 로그가 있습니다. 모든 날짜의 로그를 지웁니다. 되돌릴 수 없습니다`
}

/** 이어서 받은 로그를 뒤에 붙인다. 앞에서 읽을 수 없는 셀이 있었으면 계속 알린다. */
export function appendPage(shown: LogPage, next: LogPage): LogPage {
  return {
    ...next,
    logs: [...shown.logs, ...next.logs],
    has_unreadable: shown.has_unreadable || next.has_unreadable,
  }
}

/** 고른 날짜가 남아 있으면 그대로, 아니면 가장 최근 날짜. dates는 최신순이다. */
export function pickDate(dates: string[], selected: string | null): string | null {
  return selected !== null && dates.includes(selected) ? selected : (dates[0] ?? null)
}

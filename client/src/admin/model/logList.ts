import { LOG_LEVELS, type LogPage } from './logApi.ts'

/** 그날 전체의 로그 수. */
export function sumCounts(counts: LogPage['counts']): number {
  return LOG_LEVELS.reduce((total, level) => total + counts[level], 0)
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

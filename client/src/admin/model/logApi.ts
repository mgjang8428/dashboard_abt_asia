import { api } from '../../api/api.ts'

/** 낮은 레벨부터. 화면의 버튼 순서이기도 하다. */
export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const

export type LogLevel = (typeof LOG_LEVELS)[number]

export interface LogEntry {
  time: string
  level: LogLevel
  api: string
  message: string
}

export interface LogPage {
  /** 최신순. */
  logs: LogEntry[]
  /** 그날 전체의 레벨별 로그 수. */
  counts: Record<LogLevel, number>
  /** 이어서 볼 때 before로 보낼 값. 더 없으면 null. */
  next_before: number | null
  /** 읽을 수 없는 셀이 있었는지. */
  has_unreadable: boolean
}

export interface LogQuery {
  date: string
  /** null이면 모든 레벨. */
  level: LogLevel | null
  /** null이면 처음부터. */
  before: number | null
}

/** 로그가 있는 날짜를 최신순으로 받는다. */
export async function getLogDates(): Promise<string[]> {
  return (await api.get<string[]>('/admin/logs/dates')).data
}

/** 고른 날짜의 로그를 나눠 받는다. 고르지 않은 조건은 보내지 않는다. */
export async function getLogs({ date, level, before }: LogQuery): Promise<LogPage> {
  const params: Record<string, string> = { date }
  if (level !== null) params.level = level
  if (before !== null) params.before = String(before)
  return (await api.get<LogPage>('/admin/logs', params)).data
}

/** 그날의 로그를 모두 지운다. */
export async function deleteLogs(date: string): Promise<void> {
  await api.delete('/admin/logs', { date })
}

/** 모든 날짜의 로그를 지운다. */
export async function deleteAllLogs(): Promise<void> {
  await api.delete('/admin/logs/all')
}

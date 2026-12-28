import { useEffect } from 'react'
import { useStore } from 'zustand'
import type { SyncLog, SyncLogLevel, SyncResult, SyncRun, SyncStatus } from '../../../../model/admin/syncApi.ts'
import {
  describeExcludedRows,
  describePending,
  filterSyncLogs,
  formatDuration,
  formatLogTime,
  formatSyncTime,
  hasCounts,
  SYNC_COUNTS,
  SYNC_LOG_LEVELS,
  SYNC_RESULT_LABELS,
  type PendingNotice,
} from '../../../../model/admin/syncList.ts'
import { syncStore } from '../../../../store/admin/syncStore.ts'

/** 현황에 보여줄 값. */
export interface StatusView {
  /** RAW를 읽지 못했으면 null. */
  rawCount: string | null
  /** 명부의 행 수와 직원 수가 다른 이유를 한 줄씩. 보여줄 것이 없으면 빈 배열. */
  rawNotes: string[]
  rawMessage: string | null
  cleanedCount: string
  /** 실행한 적이 없으면 null. */
  last: { success: string; run: string } | null
  /** RAW를 읽지 못했으면 null. */
  pending: PendingNotice | null
}

export function toStatusView(status: SyncStatus): StatusView {
  const { raw, cleaned, last_success_at, last_run } = status
  return {
    rawCount: raw.count === null ? null : `${raw.count}명`,
    rawNotes: describeExcludedRows(raw),
    rawMessage: raw.message,
    cleanedCount: `${cleaned.count}명`,
    last: last_run && {
      success: last_success_at === null ? '없음' : formatSyncTime(last_success_at),
      run: `${formatSyncTime(last_run.started_at)} · ${SYNC_RESULT_LABELS[last_run.result]}`,
    },
    pending: describePending(status.pending),
  }
}

/** 방금 끝난 실행의 결과. */
export interface FinishedView {
  succeeded: boolean
  message: string
  summary: string
}

export function toFinishedView(run: SyncRun): FinishedView {
  return {
    succeeded: run.result === 'SUCCESS',
    message: run.message,
    summary: SYNC_COUNTS.map(({ key, label }) => `${label} ${run[key]}`).join(', '),
  }
}

/** 실행 기록의 한 줄. */
export interface RunView {
  runId: number
  startedAt: string
  result: SyncResult
  resultLabel: string
  counts: { label: string; value: number | string }[]
  duration: string
}

export function toRunView(run: SyncRun): RunView {
  return {
    runId: run.run_id,
    startedAt: formatSyncTime(run.started_at),
    result: run.result,
    resultLabel: SYNC_RESULT_LABELS[run.result],
    counts: SYNC_COUNTS.map(({ key, label }) => ({ label, value: hasCounts(run) ? run[key] : '-' })),
    duration: formatDuration(run),
  }
}

/** 고른 레벨의 로그와, 보여줄 것이 없을 때의 안내. */
export function toLogsView(logs: SyncLog[], level: SyncLogLevel | null) {
  return {
    logs: filterSyncLogs(logs, level).map(({ created_at, level, key, message }) => ({
      time: formatLogTime(created_at),
      level,
      key,
      message,
    })),
    emptyMessage: logs.length > 0 && level ? `${level} 로그가 없습니다` : '로그가 없습니다',
  }
}

export type LogView = ReturnType<typeof toLogsView>['logs'][number]

/** 직원 데이터 수동 동기화 화면의 상태와 동작. */
export function useSync() {
  const statusState = useStore(syncStore, (s) => s.statusState)
  const status = useStore(syncStore, (s) => s.status)
  const runsState = useStore(syncStore, (s) => s.runsState)
  const runs = useStore(syncStore, (s) => s.runs)
  const running = useStore(syncStore, (s) => s.running)
  const finishedRun = useStore(syncStore, (s) => s.finishedRun)
  const startError = useStore(syncStore, (s) => s.startError)
  const resetting = useStore(syncStore, (s) => s.resetting)
  const resetResult = useStore(syncStore, (s) => s.resetResult)
  const resetError = useStore(syncStore, (s) => s.resetError)
  const selectedRunId = useStore(syncStore, (s) => s.selectedRunId)
  const logsState = useStore(syncStore, (s) => s.logsState)
  const logs = useStore(syncStore, (s) => s.logs)
  const level = useStore(syncStore, (s) => s.level)

  useEffect(() => {
    void syncStore.getState().open()
  }, [])

  const selected = runs.find(({ run_id }) => run_id === selectedRunId)

  return {
    statusState,
    status: status && toStatusView(status),
    runsState,
    runs: runs.map(toRunView),
    running,
    finished: finishedRun && toFinishedView(finishedRun),
    startError,
    resetting,
    resetResult,
    resetError,
    selectedRun: selected ? toRunView(selected) : null,
    logsState,
    logsView: toLogsView(logs, level),
    levels: SYNC_LOG_LEVELS,
    level,
    start: () => void syncStore.getState().start(),
    reset: () => void syncStore.getState().reset(),
    retryStatus: () => void syncStore.getState().loadStatus(),
    retryRuns: () => void syncStore.getState().loadRuns(),
    selectRun: (runId: number) => void syncStore.getState().selectRun(runId),
    retryLogs: () => {
      if (selectedRunId !== null) void syncStore.getState().selectRun(selectedRunId)
    },
    selectLevel: (value: SyncLogLevel | null) => syncStore.getState().selectLevel(value),
  }
}

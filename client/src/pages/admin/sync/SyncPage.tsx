import { useSync } from './hooks/useSync.ts'
import LevelFilter from '../components/LevelFilter.tsx'
import SyncAction from './components/SyncAction.tsx'
import SyncLogTable from './components/SyncLogTable.tsx'
import SyncResetZone from './components/SyncResetZone/SyncResetZone.tsx'
import SyncRunTable from './components/SyncRunTable.tsx'
import SyncStatusPanel from './components/SyncStatusPanel.tsx'

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert" className="text-sm text-red-700">
        {message}
      </p>
      <button type="button" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}

const loading = <p className="text-sm text-gray-500">불러오는 중...</p>

function SyncPage() {
  const {
    statusState,
    status,
    runsState,
    runs,
    running,
    finished,
    startError,
    resetting,
    resetResult,
    resetError,
    selectedRun,
    logsState,
    logsView,
    levels,
    level,
    start,
    reset,
    retryStatus,
    retryRuns,
    selectRun,
    retryLogs,
    selectLevel,
  } = useSync()

  return (
    <div className="flex flex-col gap-6">
      <h3>직원 데이터 수동 동기화</h3>

      <section className="flex max-w-3xl flex-col gap-3">
        <h4>현황</h4>
        {statusState === 'loading' && loading}
        {statusState === 'error' && <LoadError message="현황을 불러오지 못했습니다" onRetry={retryStatus} />}
        {statusState === 'ready' && status && <SyncStatusPanel status={status} />}
      </section>

      <SyncAction
        running={running}
        resetting={resetting}
        finished={finished}
        startError={startError}
        onStart={start}
      />

      <section className="flex flex-col gap-3">
        <h4>실행 기록</h4>
        {runsState === 'loading' && loading}
        {runsState === 'error' && <LoadError message="실행 기록을 불러오지 못했습니다" onRetry={retryRuns} />}
        {runsState === 'ready' &&
          (runs.length === 0 ? (
            <p className="text-sm text-gray-500">아직 실행한 기록이 없습니다</p>
          ) : (
            <SyncRunTable runs={runs} selectedRunId={selectedRun?.runId ?? null} onSelect={selectRun} />
          ))}
      </section>

      {selectedRun && (
        <section className="flex flex-col gap-3">
          <h4>로그 ({selectedRun.startedAt} 실행)</h4>
          <LevelFilter levels={levels} selected={level} onSelect={selectLevel} />
          {logsState === 'loading' && loading}
          {logsState === 'error' && <LoadError message="로그를 불러오지 못했습니다" onRetry={retryLogs} />}
          {logsState === 'ready' && (
            <SyncLogTable {...logsView} />
          )}
        </section>
      )}

      <SyncResetZone
        running={running}
        resetting={resetting}
        result={resetResult}
        error={resetError}
        onReset={reset}
      />
    </div>
  )
}

export default SyncPage

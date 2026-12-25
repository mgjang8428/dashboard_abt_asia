import type { FinishedView } from '../viewmodel/useSync.ts'

interface Props {
  running: boolean
  /** 초기화 중. 동기화를 누를 수 없다. */
  resetting: boolean
  finished: FinishedView | null
  startError: string | null
  onStart: () => void
}

/** 실행 버튼과 방금 실행한 결과. */
function SyncAction({ running, resetting, finished, startError, onStart }: Props) {
  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" onClick={onStart} disabled={running || resetting}>
        {running ? '동기화하는 중...' : '지금 동기화'}
      </button>

      <div role="status" className="flex flex-col gap-1 text-sm">
        {running && <p className="text-gray-500">동기화하는 중입니다. 시간이 걸릴 수 있습니다</p>}
        {finished && (
          <>
            {finished.succeeded ? (
              <p className="font-medium text-green-700">동기화에 성공했습니다</p>
            ) : (
              <p className="font-medium text-red-700">동기화에 실패했습니다: {finished.message}</p>
            )}
            <p className="text-gray-700 tabular-nums">{finished.summary}</p>
          </>
        )}
      </div>

      {startError && (
        <p role="alert" className="text-sm text-red-700">
          {startError}
        </p>
      )}
    </div>
  )
}

export default SyncAction

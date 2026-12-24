import type { LogLevel } from '../model/logApi.ts'
import { useSystemLog } from '../viewmodel/useSystemLog.ts'
import ConfirmDialog from './ConfirmDialog.tsx'
import LogTable from './LogTable.tsx'

/** 레벨 버튼의 색. 고른 버튼은 바탕을 채운다. */
const filters: { level: LogLevel | null; style: string; selected: string }[] = [
  { level: null, style: 'border-gray-300 text-gray-900', selected: 'bg-gray-900 text-white hover:bg-gray-900' },
  { level: 'DEBUG', style: 'border-gray-300 text-gray-600', selected: 'bg-gray-600 text-white hover:bg-gray-600' },
  { level: 'INFO', style: 'border-blue-300 text-blue-700', selected: 'bg-blue-700 text-white hover:bg-blue-700' },
  { level: 'WARN', style: 'border-yellow-400 text-yellow-800', selected: 'bg-yellow-300 text-yellow-950 hover:bg-yellow-300' },
  { level: 'ERROR', style: 'border-red-300 text-red-700', selected: 'bg-red-700 text-white hover:bg-red-700' },
]

const secondaryButton = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
const dangerButton = 'border border-gray-300 bg-white text-red-700 hover:bg-red-50'

function SystemLogPage() {
  const {
    dates,
    datesState,
    date,
    level,
    logsState,
    page,
    counts,
    total,
    loadingMore,
    moreError,
    deleting,
    deleteError,
    refresh,
    retryLogs,
    loadMore,
    selectDate,
    selectLevel,
    remove,
    removeAll,
    confirmation,
    confirm,
    cancelConfirm,
  } = useSystemLog()

  return (
    <main className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3>시스템 로그</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={deleting !== null || datesState === 'loading'}
            className={secondaryButton}
          >
            새로고침
          </button>
          <button
            type="button"
            onClick={removeAll}
            disabled={deleting !== null || datesState !== 'ready' || dates.length === 0}
            className={dangerButton}
          >
            {deleting === 'all' ? '전체 삭제하는 중...' : '전체 로그 삭제'}
          </button>
        </div>
      </div>

      <p className="text-sm text-gray-500">일부 오류 로그는 GAS 실행 기록을 확인하여야 합니다.</p>

      {deleteError && (
        <p role="alert" className="text-sm text-red-700">
          {deleteError}
        </p>
      )}

      {datesState === 'error' ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            로그 날짜를 불러오지 못했습니다
          </p>
          <button type="button" onClick={refresh}>
            다시 시도
          </button>
        </div>
      ) : dates.length === 0 ? (
        <p className="text-sm text-gray-500">{datesState === 'loading' ? '불러오는 중...' : '로그가 없습니다'}</p>
      ) : (
        <div className="flex flex-col gap-4 md:flex-row md:items-start">
          <nav aria-label="로그 날짜" className="max-h-48 shrink-0 overflow-y-auto md:max-h-[70vh] md:w-40">
            <ul className="flex flex-col gap-1 p-1">
              {dates.map((value) => (
                <li key={value}>
                  <button
                    type="button"
                    onClick={() => selectDate(value)}
                    disabled={deleting !== null}
                    aria-current={date === value ? 'true' : undefined}
                    className="w-full bg-transparent text-left text-gray-700 tabular-nums hover:bg-gray-100 aria-[current=true]:bg-gray-200 aria-[current=true]:font-semibold"
                  >
                    {value}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <section className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {filters.map((filter) => (
                  <button
                    key={filter.level ?? 'ALL'}
                    type="button"
                    onClick={() => selectLevel(filter.level)}
                    disabled={deleting !== null}
                    aria-pressed={level === filter.level}
                    className={`rounded-full border px-4 py-1.5 ${
                      level === filter.level
                        ? `border-transparent ${filter.selected}`
                        : `bg-white hover:bg-gray-50 ${filter.style}`
                    }`}
                  >
                    {filter.level ?? '전체'} {counts && (filter.level ? counts[filter.level] : total)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={remove}
                disabled={deleting !== null || total === null || datesState === 'loading'}
                className={dangerButton}
              >
                {deleting === 'date' ? '삭제하는 중...' : '이 날짜의 로그 삭제'}
              </button>
            </div>

            {logsState === 'loading' && <p className="text-sm text-gray-500">불러오는 중...</p>}

            {logsState === 'error' && (
              <div className="flex flex-col items-start gap-3">
                <p role="alert" className="text-sm text-red-700">
                  로그를 불러오지 못했습니다
                </p>
                <button type="button" onClick={retryLogs} disabled={deleting !== null}>
                  다시 시도
                </button>
              </div>
            )}

            {logsState === 'ready' && page && (
              <>
                {page.has_unreadable && (
                  <p role="alert" className="text-sm text-yellow-800">
                    읽을 수 없는 셀이 있어 일부 로그가 보이지 않습니다. 시트를 확인해 주세요
                  </p>
                )}
                <LogTable
                  logs={page.logs}
                  emptyMessage={level ? `${level} 로그가 없습니다` : '로그가 없습니다'}
                />
                {moreError && (
                  <p role="alert" className="text-sm text-red-700">
                    더 불러오지 못했습니다: {moreError}
                  </p>
                )}
                {page.next_before !== null && (
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore || deleting !== null}
                    className={`self-center ${secondaryButton}`}
                  >
                    {loadingMore ? '불러오는 중...' : moreError ? '다시 시도' : '더 보기'}
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {confirmation && <ConfirmDialog {...confirmation} onConfirm={confirm} onCancel={cancelConfirm} />}
    </main>
  )
}

export default SystemLogPage

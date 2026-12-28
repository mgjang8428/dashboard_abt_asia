import type { SyncResult } from '../../../../model/admin/syncApi.ts'
import type { RunView } from '../hooks/useSync.ts'

const resultStyles: Record<SyncResult, string> = {
  SUCCESS: 'bg-green-50 text-green-700',
  FAILED: 'bg-red-50 text-red-700',
  RUNNING: 'bg-blue-50 text-blue-700',
  INTERRUPTED: 'bg-yellow-100 text-yellow-800',
}

interface Props {
  /** 비어 있지 않다. */
  runs: RunView[]
  selectedRunId: number | null
  onSelect: (runId: number) => void
}

function SyncRunTable({ runs, selectedRunId, onSelect }: Props) {
  const columns = ['시작 시각', '결과', ...runs[0].counts.map(({ label }) => label), '걸린 시간']

  return (
    <div className="max-h-48 overflow-auto rounded-xs border border-gray-200 bg-white md:max-h-96">
      <table className="whitespace-nowrap">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {runs.map((run) => (
            // 줄 어디를 눌러도 고른다. 키보드로는 시작 시각 버튼을 쓴다
            <tr
              key={run.runId}
              onClick={() => onSelect(run.runId)}
              className={`cursor-pointer ${selectedRunId === run.runId ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
            >
              <td>
                <button
                  type="button"
                  aria-current={selectedRunId === run.runId ? 'true' : undefined}
                  className="bg-transparent p-0 text-blue-700 underline hover:bg-transparent"
                >
                  {run.startedAt}
                </button>
              </td>
              <td>
                <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold ${resultStyles[run.result]}`}>
                  {run.resultLabel}
                </span>
              </td>
              {run.counts.map(({ label, value }) => (
                <td key={label}>{value}</td>
              ))}
              <td>{run.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default SyncRunTable

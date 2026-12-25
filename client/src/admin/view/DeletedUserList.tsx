import type { DeletedRow } from '../viewmodel/useDeletedUsers.ts'

interface Props {
  loadState: 'loading' | 'error' | 'ready'
  rows: DeletedRow[]
  onRetry: () => void
}

const columns = ['사번', '성명', '법인명', '팀', '삭제 시각']

/** 삭제된 직원 목록. 보기만 한다. */
function DeletedUserList({ loadState, rows, onRetry }: Props) {
  if (loadState === 'loading') {
    return <p className="text-sm text-gray-500">불러오는 중...</p>
  }

  if (loadState === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-red-700">
          삭제된 직원 목록을 불러오지 못했습니다
        </p>
        <button type="button" onClick={onRetry}>
          다시 시도
        </button>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xs border border-gray-200 bg-white">
      <table className="whitespace-nowrap">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-6 text-center text-gray-500">
                삭제된 직원이 없습니다
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.employeeId}>
                <td>{row.employeeNo}</td>
                <td className="font-medium text-gray-900">{row.name}</td>
                <td>{row.corporation}</td>
                <td>{row.team}</td>
                <td className="tabular-nums">{row.deletedAt}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default DeletedUserList

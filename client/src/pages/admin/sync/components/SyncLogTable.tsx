import type { LogView } from '../hooks/useSync.ts'
import LevelBadge from '../../components/LevelBadge.tsx'

interface Props {
  logs: LogView[]
  /** 보여줄 로그가 없을 때의 안내. */
  emptyMessage: string
}

function SyncLogTable({ logs, emptyMessage }: Props) {
  return (
    <div className="overflow-x-auto rounded-xs border border-gray-200 bg-white">
      {/* 긴 내용이 표를 넓히지 않게 열 너비를 고정하고 줄바꿈한다 */}
      <table className="min-w-xl table-fixed">
        <thead>
          <tr>
            <th className="w-28">시각</th>
            <th className="w-24">레벨</th>
            <th className="w-32">사번</th>
            <th>내용</th>
          </tr>
        </thead>
        <tbody className="align-top">
          {logs.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-6 text-center text-gray-500">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            // 로그에는 번호가 없고 순서가 바뀌지 않으므로 순서를 key로 쓴다
            logs.map(({ time, level, key, message }, index) => (
              <tr key={index}>
                <td className="tabular-nums">{time}</td>
                <td>
                  <LevelBadge level={level} />
                </td>
                <td className="wrap-anywhere">{key}</td>
                <td className="wrap-anywhere whitespace-pre-wrap">{message}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default SyncLogTable

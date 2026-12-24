import type { LogEntry, LogLevel } from '../model/logApi.ts'

const levelStyles: Record<LogLevel, string> = {
  DEBUG: 'bg-gray-100 text-gray-700',
  INFO: 'bg-blue-50 text-blue-700',
  WARN: 'bg-yellow-100 text-yellow-800',
  ERROR: 'bg-red-50 text-red-700',
}

interface Props {
  logs: LogEntry[]
  /** 보여줄 로그가 없을 때의 안내. */
  emptyMessage: string
}

function LogTable({ logs, emptyMessage }: Props) {
  return (
    <div className="overflow-x-auto rounded-xs border border-gray-200 bg-white">
      {/* 긴 내용이 표를 넓히지 않게 열 너비를 고정하고 줄바꿈한다 */}
      <table className="min-w-xl table-fixed">
        <thead>
          <tr>
            <th className="w-28">시각</th>
            <th className="w-24">레벨</th>
            <th className="w-1/4">API</th>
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
            // 로그에는 번호가 없고, 목록은 뒤에 붙기만 하므로 순서를 key로 쓴다
            logs.map(({ time, level, api, message }, index) => (
              <tr key={index}>
                <td className="tabular-nums">{time}</td>
                <td>
                  <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold ${levelStyles[level]}`}>
                    {level}
                  </span>
                </td>
                <td className="wrap-anywhere">{api}</td>
                <td className="wrap-anywhere whitespace-pre-wrap">{message}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export default LogTable

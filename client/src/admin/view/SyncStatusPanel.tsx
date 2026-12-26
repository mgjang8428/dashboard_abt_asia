import type { ReactNode } from 'react'
import type { StatusView } from '../viewmodel/useSync.ts'

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 bg-white p-4">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="text-gray-900 tabular-nums">{children}</dd>
    </div>
  )
}

/** 두 시트의 직원 수와 최근 동기화. */
function SyncStatusPanel({ status }: { status: StatusView }) {
  const { rawCount, rawNotes, rawMessage, cleanedCount, last, mismatch } = status

  return (
    <div className="flex flex-col gap-2">
      <dl className="grid gap-px overflow-hidden rounded-xs border border-gray-200 bg-gray-200 sm:grid-cols-2">
        <Item label="RAW 시트 직원 수">
          {rawCount ?? (
            <>
              확인할 수 없음
              <span className="block text-sm text-red-700">{rawMessage}</span>
            </>
          )}
          {rawNotes.map((note) => (
            <span key={note} className="block text-sm text-gray-500">
              {note}
            </span>
          ))}
        </Item>
        <Item label="정제 시트 직원 수">{cleanedCount}</Item>
        {last && (
          <>
            <Item label="마지막 성공">{last.success}</Item>
            <Item label="마지막 실행">{last.run}</Item>
          </>
        )}
      </dl>
      {!last && <p className="text-sm text-gray-500">아직 동기화한 적이 없습니다</p>}
      {mismatch && (
        <p className="text-sm text-yellow-800">
          최근 실행의 건너뜀 건수와 로그를 확인해 주세요. 초기화했다면 다시 동기화해 주세요
        </p>
      )}
    </div>
  )
}

export default SyncStatusPanel

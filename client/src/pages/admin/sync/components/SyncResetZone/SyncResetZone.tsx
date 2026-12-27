import { useState } from 'react'
import type { SyncResetResult } from '../../../../../model/admin/syncApi.ts'
import SyncResetDialog from './components/SyncResetDialog.tsx'

interface Props {
  /** 동기화 중. 초기화를 누를 수 없다. */
  running: boolean
  resetting: boolean
  result: SyncResetResult | null
  error: string | null
  onReset: () => void
}

/** 되돌릴 수 없는 작업을 모은 "작업 주의" 그룹. */
function SyncResetZone({ running, resetting, result, error, onReset }: Props) {
  const [confirming, setConfirming] = useState(false)

  return (
    <section
      aria-labelledby="sync-reset-title"
      className="flex max-w-3xl flex-col items-start gap-3 rounded-md border border-red-700 p-4"
    >
      <h4 id="sync-reset-title">작업 주의</h4>
      <p className="text-sm">
        직원과 계정을 지우고 처음부터 다시 동기화할 때 씁니다. 사번이 있는 직원과 그 계정을 시트에서 실제로
        지웁니다. 임의 사용자와 본인의 계정, 이들이 받은 면접관 초대는 남기고 나머지 면접관 초대도 지웁니다.
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={running || resetting}
        className="bg-red-700 hover:bg-red-800 focus-visible:outline-red-700"
      >
        {resetting ? '초기화하는 중...' : '동기화 초기화'}
      </button>

      <div role="status" className="text-sm">
        {resetting && <p className="text-gray-500">초기화하는 중입니다. 시간이 걸릴 수 있습니다</p>}
        {result && (
          <p className="font-medium text-green-700 tabular-nums">
            초기화했습니다. 지운 직원 {result.employees}명, 계정 {result.accounts}개, 면접관 초대{' '}
            {result.invitations}건
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {/* 열 때마다 새로 그려 입력이 비어 있게 한다 */}
      {confirming && (
        <SyncResetDialog
          onConfirm={() => {
            setConfirming(false)
            onReset()
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  )
}

export default SyncResetZone

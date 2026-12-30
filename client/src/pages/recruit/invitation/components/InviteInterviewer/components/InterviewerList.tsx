import { useState } from 'react'
import type { useInvite } from '../hooks/useInvite.ts'

const secondary = 'shrink-0 border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50'

type Invite = ReturnType<typeof useInvite>

interface Props extends Pick<Invite, 'rows' | 'asking' | 'saving' | 'cancelError'> {
  onAsk: (invitationId: number) => void
  onKeep: () => void
  onCancel: () => void
}

/** 초대된 면접관 목록과 초대 취소. */
function InterviewerList({ rows, asking, saving, cancelError, onAsk, onKeep, onCancel }: Props) {
  /** 그대로 두기를 눌러 초점을 돌려줄 줄. */
  const [returnId, setReturnId] = useState<number | null>(null)

  return (
    <>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">초대된 면접관이 없습니다</p>
      ) : (
        <>
          <h5 className="text-sm font-bold text-gray-500">초대된 면접관 {rows.length}명</h5>
          <ul className="flex flex-col divide-y divide-gray-200">
            {rows.map((row) => (
              <li key={row.id} className="py-2">
                {asking === row.id ? (
                  <div key="asking" className="flex flex-col gap-1 rounded-md border border-gray-300 bg-gray-50 p-3 text-sm">
                    <p className="font-bold break-all text-gray-900">{row.name} 님의 초대를 취소할까요?</p>
                    <p>이 공고의 지원자를 바로 볼 수 없게 됩니다.</p>
                    <div className="mt-1 flex justify-end gap-2">
                      <button
                        type="button"
                        autoFocus
                        disabled={saving}
                        onClick={() => {
                          setReturnId(row.id)
                          onKeep()
                        }}
                        className={secondary}
                      >
                        그대로 두기
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={onCancel}
                        className="px-3 py-1 text-xs"
                      >
                        초대 취소
                      </button>
                    </div>
                  </div>
                ) : (
                  <div key="row" className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-all text-gray-900">{row.name}</p>
                      {row.detail && <p className="text-xs break-all text-gray-500">{row.detail}</p>}
                    </div>
                    <button
                      type="button"
                      autoFocus={returnId === row.id}
                      disabled={saving}
                      onClick={() => {
                        setReturnId(null)
                        onAsk(row.id)
                      }}
                      className={secondary}
                    >
                      초대 취소
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {cancelError && (
        <p role="alert" className="text-sm text-red-700">
          {cancelError}
        </p>
      )}
    </>
  )
}

export default InterviewerList

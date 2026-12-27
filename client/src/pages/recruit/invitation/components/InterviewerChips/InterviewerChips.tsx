import ConfirmDialog from '../../../../../components/ConfirmDialog.tsx'
import type { InterviewerChip } from '../../../hooks/boardDisplay.ts'
import { useInterviewers } from './hooks/useInterviewers.ts'

/** 면접관 이름. 초대 번호가 있는 면접관(관리자에게만 온다)은 ✕로 취소한다. */
function InterviewerChips({ chips }: { chips: InterviewerChip[] }) {
  const { saving, error, asking, ask, dismiss, confirm } = useInterviewers()

  return (
    <>
      {chips.length === 0 && <span className="text-sm text-gray-500">초대된 면접관이 없습니다</span>}
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-medium text-gray-700"
        >
          면접관 {chip.name}
          {chip.invitationId !== null && (
            <button
              type="button"
              aria-label={`${chip.name} 초대 취소`}
              disabled={saving}
              onClick={() => ask(chip)}
              className="rounded-full bg-transparent px-1 py-0 text-xs text-gray-600 hover:bg-gray-300"
            >
              ✕
            </button>
          )}
        </span>
      ))}
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
      {asking && (
        <ConfirmDialog
          title="면접관 초대 취소"
          message={`${asking.name}${asking.team && ` (${asking.team})`} 님은 이 공고의 지원자를 바로 볼 수 없게 됩니다`}
          confirmLabel="초대 취소"
          danger
          onConfirm={confirm}
          onCancel={dismiss}
        />
      )}
    </>
  )
}

export default InterviewerChips

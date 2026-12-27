import { useState } from 'react'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { toInterviewerChips, type InterviewerChip } from '../../../../hooks/boardDisplay.ts'

/** 면접관 이름과 초대 취소. 취소는 한 번 더 물은 뒤 저장한다. */
export function useInterviewers() {
  const board = useRecruitStore((s) => s.board)
  const saving = useRecruitStore((s) => s.savingInvitation)
  const error = useRecruitStore((s) => s.cancelError)
  const [asking, setAsking] = useState<InterviewerChip | null>(null)

  return {
    chips: board ? toInterviewerChips(board) : [],
    saving,
    error,
    /** 취소할지 묻는 중인 면접관. */
    asking,
    ask: setAsking,
    dismiss: () => setAsking(null),
    confirm: () => {
      setAsking(null)
      if (asking?.invitationId != null) void useRecruitStore.getState().cancelInterviewer(asking.invitationId)
    },
  }
}

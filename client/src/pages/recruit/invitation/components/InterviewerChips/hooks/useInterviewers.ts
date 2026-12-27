import { useState } from 'react'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import type { InterviewerChip } from '../../../../hooks/boardDisplay.ts'

/** 면접관의 초대 취소. 한 번 더 물은 뒤 저장한다. */
export function useInterviewers() {
  const saving = useRecruitStore((s) => s.savingInvitation)
  const error = useRecruitStore((s) => s.cancelError)
  const [asking, setAsking] = useState<InterviewerChip | null>(null)

  return {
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

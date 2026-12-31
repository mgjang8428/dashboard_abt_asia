import type { ApplicantProfile } from '../../../../../../model/recruit/applicantApi.ts'
import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { useAuthStore } from '../../../../../../store/auth/authStore.ts'
import { selectBoard } from '../../../../../../store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { toDetail } from '../../../../hooks/boardDisplay.ts'
import { useShownApplicants } from '../../../../hooks/useShownApplicants.ts'

/** 지원자를 고치는 동작. */
export interface ApplicantEditing {
  onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
  onMemoChange: (applicantId: number, value: string) => void
  onMemoCancel: (applicantId: number) => void
  onMemoSave: (applicantId: number) => void
  onDelete: (applicantId: number) => void
}

const editing: ApplicantEditing = {
  onSave: (applicantId, updatedAt, changes) =>
    useRecruitStore.getState().editApplicant(applicantId, updatedAt, changes),
  onMemoChange: (applicantId, value) => useRecruitStore.getState().changeMemo(applicantId, value),
  onMemoCancel: (applicantId) => useRecruitStore.getState().cancelMemo(applicantId),
  onMemoSave: (applicantId) => void useRecruitStore.getState().saveMemo(applicantId),
  onDelete: (applicantId) => void useRecruitStore.getState().removeApplicant(applicantId),
}

const move = (applicantId: number, stage: ApplicantStage) =>
  void useRecruitStore.getState().moveApplicant(applicantId, stage)

/** 고른 지원자의 상세와, 관리자가 옮기고 고치는 동작. */
export function useApplicantDetail() {
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const job = useRecruitStore((s) => selectBoard(s)?.posting.job)
  const selectedId = useRecruitStore((s) => s.selectedId)
  const pendingMoves = useRecruitStore((s) => s.pendingMoves)
  const savingIds = useRecruitStore((s) => s.savingIds)
  const memoDrafts = useRecruitStore((s) => s.memoDrafts)
  const memoErrors = useRecruitStore((s) => s.memoErrors)
  const deleteErrors = useRecruitStore((s) => s.deleteErrors)
  const selected = useShownApplicants().find((applicant) => applicant.applicant_id === selectedId)

  return {
    /** 고른 지원자가 없으면 null. */
    detail: selected
      ? toDetail(selected, {
          job,
          moving: selected.applicant_id in pendingMoves,
          saving: selected.applicant_id in pendingMoves || savingIds.includes(selected.applicant_id),
          memoDraft: memoDrafts[selected.applicant_id],
          memoError: memoErrors[selected.applicant_id],
          deleteError: deleteErrors[selected.applicant_id],
        })
      : null,
    /** 옮길 수 없는 사람에게는 없다. */
    onMove: isAdmin ? move : undefined,
    /** 고칠 수 없는 사람에게는 없다. */
    editing: isAdmin ? editing : undefined,
  }
}

import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { useAuthStore } from '../../../../../../store/auth/authStore.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { toCardColumns } from '../../../../hooks/boardDisplay.ts'
import { useShownApplicants } from '../../../../hooks/useShownApplicants.ts'

/** 보드의 카드와 동작. */
export function useBoardCards() {
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const selectedId = useRecruitStore((s) => s.selectedId)
  const pendingMoves = useRecruitStore((s) => s.pendingMoves)
  const savingIds = useRecruitStore((s) => s.savingIds)
  const applicants = useShownApplicants()

  return {
    columns: toCardColumns(applicants, pendingMoves, savingIds),
    selectedId,
    /** 관리자는 마감 공고의 카드도 옮긴다. */
    canMove: isAdmin,
    move: (applicantId: number, stage: ApplicantStage) =>
      void useRecruitStore.getState().moveApplicant(applicantId, stage),
    toggle: (applicantId: number) => useRecruitStore.getState().toggleApplicant(applicantId),
  }
}

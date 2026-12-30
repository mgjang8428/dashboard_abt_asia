import { applyMoves } from '../../../model/recruit/board.ts'
import type { Applicant } from '../../../model/recruit/postingApi.ts'
import { selectBoard } from '../../../store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../store/recruit/recruitStore.ts'

/** 저장 중인 이동까지 반영한, 펼친 공고의 지원자. 보드가 없으면 비어 있다. */
export function useShownApplicants(): Applicant[] {
  const board = useRecruitStore(selectBoard)
  const pendingMoves = useRecruitStore((s) => s.pendingMoves)

  return board ? applyMoves(board.applicants, pendingMoves) : []
}

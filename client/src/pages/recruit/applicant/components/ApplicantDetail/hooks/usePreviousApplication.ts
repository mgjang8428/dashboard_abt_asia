import { useEffect, useState } from 'react'
import { STAGE_LABELS } from '../../../../../../model/recruit/board.ts'
import { findPosted } from '../../../../../../model/recruit/pastApplicant.ts'
import { selectHasAllBoards } from '../../../../../../store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { rejectedText } from '../../../../hooks/boardDisplay.ts'

/** 그 공고를 펼치고 지원자의 상세를 연 뒤, 공고 줄이 화면 밖이면 보이게 한다. */
function showRecord(postingId: string, applicantId: number) {
  void useRecruitStore.getState().showApplicant(postingId, applicantId)
  requestAnimationFrame(() =>
    document.getElementById(`posting-${postingId}`)?.querySelector('button')?.scrollIntoView({ block: 'nearest' }),
  )
}

/** 재추천 지원자의 이전 지원. 이미 받은 보드에서 찾는다. */
export function usePreviousApplication(sourceApplicantId: number) {
  const postings = useRecruitStore((s) => s.postings)
  const boards = useRecruitStore((s) => s.boards)
  const pendingMoves = useRecruitStore((s) => s.pendingMoves)
  const complete = useRecruitStore(selectHasAllBoards)
  /** 이전 지원이 없을 때 보여줄 상태. 보드를 다 받기 전에는 삭제된 것인지 알 수 없다. */
  const [absence, setAbsence] = useState<'loading' | 'missing' | 'failed'>('loading')

  const viewable = postings.flatMap((posting) =>
    posting.can_view_applicants ? (boards[posting.posting_id] ?? []) : [],
  )
  const found = findPosted(viewable, sourceApplicantId)
  const needsBoards = !found && !complete

  // 받지 못한 보드가 있으면 받는다. 받은 뒤에도 없으면 삭제된 것이다
  useEffect(() => {
    if (!needsBoards) return
    void useRecruitStore
      .getState()
      .loadAllBoards()
      .then(
        () => setAbsence('missing'),
        (error: unknown) => {
          console.error(error)
          setAbsence('failed')
        },
      )
  }, [needsBoards])

  if (!found) return { state: complete ? ('missing' as const) : absence }

  const { applicant, posting } = found
  const stage = pendingMoves[applicant.applicant_id] ?? applicant.stage
  return {
    state: 'found' as const,
    title: posting.title,
    text: stage === 'REJECTED' ? rejectedText(applicant) : `지금 ${STAGE_LABELS[stage]}`,
    show: () => showRecord(posting.posting_id, applicant.applicant_id),
  }
}

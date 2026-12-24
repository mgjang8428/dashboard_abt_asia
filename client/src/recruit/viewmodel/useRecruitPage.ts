import { useEffect } from 'react'
import { closedApplicants, toColumns } from '../model/board.ts'
import { useRecruitStore } from './recruitStore.ts'

/** 채용 공고 화면의 상태와 동작. 화면을 열면 불러오고, 떠나면 지원자 정보를 지운다. */
export function useRecruitPage() {
  const listState = useRecruitStore((s) => s.listState)
  const listError = useRecruitStore((s) => s.listError)
  const postings = useRecruitStore((s) => s.postings)
  const expandedId = useRecruitStore((s) => s.expandedId)
  const boardState = useRecruitStore((s) => s.boardState)
  const boardError = useRecruitStore((s) => s.boardError)
  const board = useRecruitStore((s) => s.board)
  const selectedId = useRecruitStore((s) => s.selectedId)

  useEffect(() => {
    void useRecruitStore.getState().open()
    return () => useRecruitStore.getState().leave()
  }, [])

  return {
    listState,
    listError,
    postings,
    expandedId,
    boardState,
    boardError,
    board,
    columns: board ? toColumns(board.applicants) : [],
    closed: board ? closedApplicants(board.applicants) : [],
    selectedId,
    selected: board?.applicants.find((applicant) => applicant.applicant_id === selectedId),
    refresh: () => void useRecruitStore.getState().open(),
    retryBoard: () => void useRecruitStore.getState().loadBoard(),
    togglePosting: (postingId: string) => void useRecruitStore.getState().togglePosting(postingId),
    toggleApplicant: (applicantId: number) => useRecruitStore.getState().toggleApplicant(applicantId),
  }
}

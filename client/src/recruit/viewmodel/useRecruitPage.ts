import { useEffect } from 'react'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import type { NewApplicant } from '../model/applicantApi.ts'
import { closedApplicants, isClosedPosting, toColumns } from '../model/board.ts'
import { useRecruitStore } from './recruitStore.ts'

/** 채용 공고 화면의 상태와 동작. 화면을 열면 불러오고, 떠나면 지원자 정보를 지운다. */
export function useRecruitPage() {
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const listState = useRecruitStore((s) => s.listState)
  const listError = useRecruitStore((s) => s.listError)
  const postings = useRecruitStore((s) => s.postings)
  const expandedId = useRecruitStore((s) => s.expandedId)
  const boardState = useRecruitStore((s) => s.boardState)
  const boardError = useRecruitStore((s) => s.boardError)
  const board = useRecruitStore((s) => s.board)
  const selectedId = useRecruitStore((s) => s.selectedId)
  const bodyOpen = useRecruitStore((s) => s.bodyOpen)
  const bodyState = useRecruitStore((s) => s.bodyState)
  const bodyError = useRecruitStore((s) => s.bodyError)
  const bodyHtml = useRecruitStore((s) => s.bodyHtml)

  useEffect(() => {
    void useRecruitStore.getState().open()
    return () => useRecruitStore.getState().leave()
  }, [])

  const expanded = postings.find((posting) => posting.posting_id === expandedId)

  return {
    listState,
    listError,
    postings,
    /** 지원자를 볼 수 있는 공고가 하나라도 있는지. */
    canViewAny: postings.some((posting) => posting.can_view_applicants),
    expandedId,
    expanded,
    /** 관리자는 마감이 아닌 공고에 지원자를 등록한다. */
    canRegister: isAdmin && expanded !== undefined && !isClosedPosting(expanded.status),
    bodyOpen,
    bodyState,
    bodyError,
    bodyHtml,
    boardState,
    boardError,
    board,
    columns: board ? toColumns(board.applicants) : [],
    closed: board ? closedApplicants(board.applicants) : [],
    selectedId,
    selected: board?.applicants.find((applicant) => applicant.applicant_id === selectedId),
    refresh: () => void useRecruitStore.getState().open(),
    retryBoard: () => void useRecruitStore.getState().loadBoard(),
    retryBody: () => void useRecruitStore.getState().loadBody(),
    toggleBody: () => void useRecruitStore.getState().toggleBody(),
    togglePosting: (postingId: string) => void useRecruitStore.getState().togglePosting(postingId),
    addApplicant: (applicant: NewApplicant) => useRecruitStore.getState().addApplicant(applicant),
    toggleApplicant: (applicantId: number) => useRecruitStore.getState().toggleApplicant(applicantId),
  }
}

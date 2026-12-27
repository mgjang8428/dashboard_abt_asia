import { useEffect } from 'react'
import { useAuthStore } from '../../../store/auth/authStore.ts'
import type { ApplicantProfile, NewApplicant } from '../../../model/recruit/applicantApi.ts'
import type { ApplicantStage } from '../../../model/recruit/postingApi.ts'
import { applyMoves, closedApplicants, isClosedPosting } from '../../../model/recruit/board.ts'
import { toSrcDoc } from '../../../model/recruit/postingBody.ts'
import { toCardColumns, toClosedCard, toDetail, toInterviewerChips, toPostingRow } from './boardDisplay.ts'
import { useRecruitStore } from '../../../store/recruit/recruitStore.ts'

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

  const pendingMoves = useRecruitStore((s) => s.pendingMoves)
  const moveError = useRecruitStore((s) => s.moveError)
  const savingIds = useRecruitStore((s) => s.savingIds)
  const memoDrafts = useRecruitStore((s) => s.memoDrafts)
  const memoErrors = useRecruitStore((s) => s.memoErrors)
  const deleteErrors = useRecruitStore((s) => s.deleteErrors)

  useEffect(() => {
    void useRecruitStore.getState().open()
    return () => useRecruitStore.getState().leave()
  }, [])

  const rows = postings.map(toPostingRow)
  const expanded = rows.find((posting) => posting.posting_id === expandedId)
  /** 저장 중인 이동까지 반영한 지원자. */
  const applicants = board ? applyMoves(board.applicants, pendingMoves) : []
  const selected = applicants.find((applicant) => applicant.applicant_id === selectedId)
  /** 본문을 받기 전에는 null, 비어 있으면 빈 문자열. */
  const bodySrcDoc = bodyHtml === null ? null : bodyHtml.trim() === '' ? '' : toSrcDoc(bodyHtml)

  return {
    listState,
    listError,
    postings: rows,
    /** 지원자를 볼 수 있는 공고가 하나라도 있는지. */
    canViewAny: postings.some((posting) => posting.can_view_applicants),
    expandedId,
    expanded,
    /** 관리자는 마감이 아닌 공고에 지원자를 등록한다. */
    canRegister: isAdmin && expanded !== undefined && !isClosedPosting(expanded.status),
    bodyOpen,
    bodyState,
    bodyError,
    bodySrcDoc,
    boardState,
    boardError,
    board,
    interviewerChips: board ? toInterviewerChips(board) : [],
    /** 관리자는 마감 공고에도 면접관을 초대한다. */
    canInvite: isAdmin,
    columns: board ? toCardColumns(applicants, pendingMoves, savingIds) : [],
    closed: closedApplicants(applicants).map((applicant) => toClosedCard(applicant, pendingMoves, savingIds)),
    names: applicants.map(({ name }) => name),
    selectedId,
    detail: selected
      ? toDetail(selected, {
          moving: selected.applicant_id in pendingMoves,
          saving: selected.applicant_id in pendingMoves || savingIds.includes(selected.applicant_id),
          memoDraft: memoDrafts[selected.applicant_id],
          memoError: memoErrors[selected.applicant_id],
          deleteError: deleteErrors[selected.applicant_id],
        })
      : null,
    /** 관리자는 마감 공고의 카드도 옮긴다. */
    canMove: isAdmin,
    moveError,
    moveApplicant: (applicantId: number, stage: ApplicantStage) =>
      void useRecruitStore.getState().moveApplicant(applicantId, stage),
    /** 관리자가 상세 패널에서 정보와 메모를 고치고 삭제하는 동작. */
    editing: {
      onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) =>
        useRecruitStore.getState().editApplicant(applicantId, updatedAt, changes),
      onMemoChange: (applicantId: number, value: string) => useRecruitStore.getState().changeMemo(applicantId, value),
      onMemoCancel: (applicantId: number) => useRecruitStore.getState().cancelMemo(applicantId),
      onMemoSave: (applicantId: number) => void useRecruitStore.getState().saveMemo(applicantId),
      onDelete: (applicantId: number) => void useRecruitStore.getState().removeApplicant(applicantId),
    },
    refresh: () => void useRecruitStore.getState().open(),
    retryBoard: () => void useRecruitStore.getState().loadBoard(),
    retryBody: () => void useRecruitStore.getState().loadBody(),
    toggleBody: () => void useRecruitStore.getState().toggleBody(),
    togglePosting: (postingId: string) => void useRecruitStore.getState().togglePosting(postingId),
    addApplicant: (applicant: NewApplicant) => useRecruitStore.getState().addApplicant(applicant),
    toggleApplicant: (applicantId: number) => useRecruitStore.getState().toggleApplicant(applicantId),
  }
}

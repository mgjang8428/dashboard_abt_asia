import { isClosedPosting } from '../../../model/recruit/board.ts'
import { useAuthStore } from '../../../store/auth/authStore.ts'
import { selectBoard, selectBoardFailure, selectBoardState } from '../../../store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../store/recruit/recruitStore.ts'
import type { PostingRow } from './boardDisplay.ts'

/** 펼친 공고의 내용에 필요한 상태와 동작. */
export function usePostingBoard(posting: PostingRow) {
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const postings = useRecruitStore((s) => s.postings)
  const bodyOpen = useRecruitStore((s) => s.bodyOpen)
  const boardState = useRecruitStore(selectBoardState)
  const failure = useRecruitStore(selectBoardFailure)
  const board = useRecruitStore(selectBoard)
  const moveError = useRecruitStore((s) => s.moveError)

  return {
    /** 지원자를 볼 수 있는 공고가 하나라도 있는지. */
    canViewAny: postings.some((item) => item.can_view_applicants),
    /** 관리자는 마감이 아닌 공고에 지원자를 등록한다. */
    canRegister: isAdmin && !isClosedPosting(posting.status),
    /** 관리자는 마감 공고에도 면접관을 초대한다. */
    canInvite: isAdmin,
    bodyOpen,
    toggleBody: () => void useRecruitStore.getState().toggleBody(),
    boardState,
    boardError: failure?.message,
    hasBoard: board !== null,
    /** 보던 보드를 최신 내용으로 바꾸지 못했는지. */
    outdated: board !== null && failure !== null,
    /** 단계를 읽을 수 없어 빠진 지원자 수. */
    excludedCount: board?.excluded_count,
    applicantCount: board?.applicants.length,
    /** 초대된 면접관의 수. */
    interviewerCount: board?.interviewer_count,
    moveError,
    retryBoard: () => void useRecruitStore.getState().loadBoard(),
  }
}

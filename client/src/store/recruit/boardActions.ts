import { ApiError } from '../../api/apiError.ts'
import { withoutCounts } from '../../model/recruit/board.ts'
import { getBoard, type Board } from '../../model/recruit/postingApi.ts'
import { reason } from './errorReason.ts'
import type { RecruitState, Requests } from './recruitStore.ts'

/** 펼친 공고의 보드와 고른 카드. */
export interface BoardSlice {
  /** idle: 부르지 않음, forbidden: 볼 권한이 없음 */
  boardState: 'idle' | 'loading' | 'error' | 'forbidden' | 'ready'
  boardError: string | null
  board: Board | null
  /** 상세 패널에 보여줄 지원자. */
  selectedId: number | null
  /** 펼친 공고의 보드를 불러온다. 볼 수 없는 공고면 부르지 않는다. */
  loadBoard: () => Promise<void>
  /** 같은 카드를 다시 고르면 닫는다. */
  toggleApplicant: (applicantId: number) => void
}

type BoardActions = Pick<BoardSlice, 'loadBoard' | 'toggleApplicant'>

/** 보드를 다시 불러올 때 함께 지우는 상태. */
export const emptyBoard = {
  boardState: 'idle',
  boardError: null,
  board: null,
  selectedId: null,
  moveError: null,
  cancelError: null,
  memoDrafts: {} as Record<number, string>,
  memoErrors: {} as Record<number, string>,
  deleteErrors: {} as Record<number, string>,
} as const

/** recruitStore의 보드 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createBoardActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: Requests,
): BoardActions {
  return {
    async loadBoard() {
      const { postings, expandedId } = get()
      const request = ++requests.board
      set(emptyBoard)
      const posting = postings.find((item) => item.posting_id === expandedId)
      if (!posting?.can_view_applicants) return
      set({ boardState: 'loading' })
      try {
        const board = await getBoard(posting.posting_id)
        if (request !== requests.board) return
        set({ boardState: 'ready', board })
      } catch (error) {
        if (request !== requests.board) return
        console.error(error)
        const forbidden = error instanceof ApiError && error.status === 403
        set({
          boardState: forbidden ? 'forbidden' : 'error',
          boardError: reason(error, '지원자를 불러오지 못했습니다'),
          ...(forbidden && { postings: withoutCounts(get().postings, posting.posting_id) }),
        })
      }
    },

    toggleApplicant(applicantId) {
      set({ selectedId: get().selectedId === applicantId ? null : applicantId })
    },
  }
}

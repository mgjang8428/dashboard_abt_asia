import { create } from 'zustand'
import { ApiError } from '../../api/apiError.ts'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import { getBoard, getPostings, type Board, type PostingListItem } from '../model/postingApi.ts'

export interface RecruitState {
  listState: 'loading' | 'error' | 'ready'
  listError: string | null
  postings: PostingListItem[]
  /** 펼친 공고. 화면을 떠나도 남기고, 로그아웃하면 지운다. */
  expandedId: string | null
  /** 직접 모두 접었는지. 화면을 떠나도 남기고, 로그아웃하면 지운다. */
  collapsedAll: boolean
  /** idle: 부르지 않음, forbidden: 볼 권한이 없음 */
  boardState: 'idle' | 'loading' | 'error' | 'forbidden' | 'ready'
  boardError: string | null
  board: Board | null
  /** 상세 패널에 보여줄 지원자. */
  selectedId: number | null
  /** 화면을 열 때 공고 목록과 펼친 공고의 보드를 불러온다. 새로고침에도 쓴다. */
  open: () => Promise<void>
  /** 펼친 공고의 보드를 불러온다. 볼 수 없는 공고면 부르지 않는다. */
  loadBoard: () => Promise<void>
  /** 공고를 펼치고 먼저 것은 접는다. 펼친 공고를 다시 고르면 접는다. */
  togglePosting: (postingId: string) => Promise<void>
  /** 같은 카드를 다시 고르면 닫는다. */
  toggleApplicant: (applicantId: number) => void
  /** 화면을 떠날 때 받아 둔 공고 목록과 지원자 정보를 지운다. 펼친 상태는 남긴다. */
  leave: () => void
  /** 펼친 상태까지 지운다. */
  reset: () => void
}

function reason(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

/** 그 공고 줄의 인원 수와 주황 개수를 지운다. */
function withoutCounts(postings: PostingListItem[], postingId: string): PostingListItem[] {
  return postings.map((posting) => {
    if (posting.posting_id !== postingId) return posting
    const { stage_counts: _counts, overdue_count: _overdue, ...rest } = posting
    return rest
  })
}

const emptyBoard = { boardState: 'idle', boardError: null, board: null, selectedId: null } as const

/** 채용 공고 화면의 상태와 동작. 화면을 떠나도 펼친 상태를 유지하려고 하나만 둔다. */
export const useRecruitStore = create<RecruitState>()((set, get) => {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let listRequest = 0
  let boardRequest = 0

  return {
    listState: 'loading',
    listError: null,
    postings: [],
    expandedId: null,
    collapsedAll: false,
    ...emptyBoard,

    async open() {
      const request = ++listRequest
      boardRequest++
      set({ listState: 'loading', listError: null, postings: [], ...emptyBoard })
      try {
        const postings = await getPostings()
        if (request !== listRequest) return
        const { expandedId, collapsedAll } = get()
        const first = postings.find((posting) => posting.can_view_applicants)
        // 볼 수 있는 공고가 하나도 없으면 펼칠 수 없다
        const opened =
          first && !collapsedAll ? (postings.find((posting) => posting.posting_id === expandedId) ?? first) : undefined
        set({ listState: 'ready', postings, expandedId: opened?.posting_id ?? null })
      } catch (error) {
        if (request !== listRequest) return
        console.error(error)
        set({ listState: 'error', listError: reason(error, '공고를 불러오지 못했습니다') })
        return
      }
      await get().loadBoard()
    },

    async loadBoard() {
      const { postings, expandedId } = get()
      const request = ++boardRequest
      set(emptyBoard)
      const posting = postings.find((item) => item.posting_id === expandedId)
      if (!posting?.can_view_applicants) return
      set({ boardState: 'loading' })
      try {
        const board = await getBoard(posting.posting_id)
        if (request !== boardRequest) return
        set({ boardState: 'ready', board })
      } catch (error) {
        if (request !== boardRequest) return
        console.error(error)
        const forbidden = error instanceof ApiError && error.status === 403
        set({
          boardState: forbidden ? 'forbidden' : 'error',
          boardError: reason(error, '지원자를 불러오지 못했습니다'),
          ...(forbidden && { postings: withoutCounts(get().postings, posting.posting_id) }),
        })
      }
    },

    async togglePosting(postingId) {
      const collapse = postingId === get().expandedId
      set({ expandedId: collapse ? null : postingId, collapsedAll: collapse })
      await get().loadBoard()
    },

    toggleApplicant(applicantId) {
      set({ selectedId: get().selectedId === applicantId ? null : applicantId })
    },

    leave() {
      listRequest++
      boardRequest++
      set({ listState: 'loading', listError: null, postings: [], ...emptyBoard })
    },

    reset() {
      get().leave()
      set({ expandedId: null, collapsedAll: false })
    },
  }
})

// 로그아웃하거나 세션이 끝나면 다음에 로그인한 사람에게 남지 않게 지운다
useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'loggedIn' && state.status !== 'loggedIn') {
    useRecruitStore.getState().reset()
  }
})

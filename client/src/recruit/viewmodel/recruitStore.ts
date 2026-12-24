import { create } from 'zustand'
import { ApiError } from '../../api/apiError.ts'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import { getBoard, getPostings, type Board, type PostingListItem } from '../model/postingApi.ts'

export interface RecruitState {
  listState: 'loading' | 'error' | 'ready'
  listError: string | null
  postings: PostingListItem[]
  /** 고른 공고. 화면을 떠나도 남기고, 로그아웃하면 지운다. */
  postingId: string | null
  /** idle: 부르지 않음, forbidden: 볼 권한이 없음 */
  boardState: 'idle' | 'loading' | 'error' | 'forbidden' | 'ready'
  boardError: string | null
  board: Board | null
  /** 상세 패널에 보여줄 지원자. */
  selectedId: number | null
  /** 화면을 열 때 공고 목록과 보드를 불러온다. 새로고침에도 쓴다. */
  open: () => Promise<void>
  /** 고른 공고의 보드를 불러온다. 볼 수 없는 공고면 부르지 않는다. */
  loadBoard: () => Promise<void>
  selectPosting: (postingId: string) => Promise<void>
  /** 같은 카드를 다시 고르면 닫는다. */
  toggleApplicant: (applicantId: number) => void
  /** 화면을 떠날 때 받아 둔 지원자 정보를 지운다. 고른 공고는 남긴다. */
  leave: () => void
  /** 고른 공고까지 지운다. */
  reset: () => void
}

function reason(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

const emptyBoard = { boardState: 'idle', boardError: null, board: null, selectedId: null } as const

/** 채용 공고 화면의 상태와 동작. 화면을 떠나도 고른 공고를 유지하려고 하나만 둔다. */
export const useRecruitStore = create<RecruitState>()((set, get) => {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let listRequest = 0
  let boardRequest = 0

  return {
    listState: 'loading',
    listError: null,
    postings: [],
    postingId: null,
    ...emptyBoard,

    async open() {
      const request = ++listRequest
      boardRequest++
      set({ listState: 'loading', listError: null, postings: [], ...emptyBoard })
      try {
        const postings = await getPostings()
        if (request !== listRequest) return
        const kept = postings.find((posting) => posting.posting_id === get().postingId)
        const opened = kept ?? postings.find((posting) => posting.can_view_applicants)
        set({ listState: 'ready', postings, postingId: opened?.posting_id ?? null })
      } catch (error) {
        if (request !== listRequest) return
        console.error(error)
        set({ listState: 'error', listError: reason(error, '공고를 불러오지 못했습니다') })
        return
      }
      await get().loadBoard()
    },

    async loadBoard() {
      const { postings, postingId } = get()
      const request = ++boardRequest
      set(emptyBoard)
      const posting = postings.find((item) => item.posting_id === postingId)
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
        })
      }
    },

    async selectPosting(postingId) {
      if (postingId === get().postingId) return
      set({ postingId })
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
      set({ postingId: null })
    },
  }
})

// 로그아웃하거나 세션이 끝나면 다음에 로그인한 사람에게 남지 않게 지운다
useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'loggedIn' && state.status !== 'loggedIn') {
    useRecruitStore.getState().reset()
  }
})

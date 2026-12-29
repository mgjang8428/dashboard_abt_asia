import { create } from 'zustand'
import { useAuthStore } from '../auth/authStore.ts'
import { createApplicantActions, type ApplicantSlice } from './applicantActions.ts'
import { createBoardActions, emptyBoards, type BoardSlice } from './boardActions.ts'
import { createBoardSync } from './boardSync.ts'
import { createInvitationActions, type InvitationSlice } from './invitationActions.ts'
import { createPostingActions, emptyBody, type PostingSlice } from './postingActions.ts'

export interface RecruitState extends PostingSlice, BoardSlice, InvitationSlice, ApplicantSlice {
  /** 화면을 떠날 때 받아 둔 공고 목록과 지원자 정보를 지운다. 펼친 상태는 남긴다. */
  leave: () => void
  /** 펼친 상태까지 지운다. */
  reset: () => void
}

/** 늦게 온 이전 응답을 버리려고 요청마다 매기는 가장 최근의 번호. */
export interface Requests {
  list: number
  body: number
}

/** 채용 공고 화면의 상태와 동작. 화면을 떠나도 펼친 상태를 유지하려고 하나만 둔다. */
export const useRecruitStore = create<RecruitState>()((set, get) => {
  // 영역별 동작이 함께 쓰므로 객체 하나를 넘긴다
  const requests: Requests = { list: 0, body: 0 }
  const sync = createBoardSync(set, get, requests)

  return {
    listState: 'loading',
    listError: null,
    postings: [],
    expandedId: null,
    collapsedAll: false,
    bodyOpen: false,
    pendingMoves: {},
    savingIds: [],
    savingInvitation: false,
    editOpen: false,
    ...emptyBoards,
    ...emptyBody,

    ...createPostingActions(set, get, requests, sync),
    ...createBoardActions(set, get, sync),
    ...createApplicantActions(set, get, requests, sync),
    ...createInvitationActions(set, get, sync),

    leave() {
      requests.list++
      requests.body++
      sync.cancel()
      set({ listState: 'loading', listError: null, postings: [], bodyOpen: false, ...emptyBoards, ...emptyBody })
    },

    reset() {
      get().leave()
      sync.reset()
      set({ expandedId: null, collapsedAll: false, pendingMoves: {}, savingIds: [], savingInvitation: false, editOpen: false })
    },
  }
})

// 로그아웃하거나 세션이 끝나면 다음에 로그인한 사람에게 남지 않게 지운다
useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'loggedIn' && state.status !== 'loggedIn') {
    useRecruitStore.getState().reset()
  }
})

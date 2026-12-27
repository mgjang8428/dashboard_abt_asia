import { createStore } from 'zustand/vanilla'
import { toErrorMessage } from '../../model/errorMessage.ts'
import { searchCandidates } from '../../model/recruit/invitation.ts'
import { getCandidates, type Candidates } from '../../model/recruit/invitationApi.ts'
import { reason } from './errorReason.ts'

export interface InviteState {
  loadState: 'loading' | 'error' | 'ready'
  /** 불러오기나 초대에 실패한 이유. */
  error: string | null
  data: Candidates
  query: string
  /** 방향키로 고른 결과의 순서. 고르기 전에는 null. */
  highlight: number | null
  /** 창이 열릴 때 후보를 불러온다. */
  open: () => Promise<void>
  /** 창이 닫히면 부른다. 뒤에 오는 결과는 버린다. */
  close: () => void
  search: (query: string) => void
  /** 검색 칸의 방향키와 Enter. 한글을 조합하는 중이면 아무것도 하지 않는다. */
  pressKey: (key: string, isComposing: boolean) => Promise<void>
  /** 초대한다. 성공하면 검색 칸을 비우고 그 사람을 목록에서 뺀다. */
  invite: (employeeId: number) => Promise<void>
}

interface Options {
  postingId: string
  /** 초대를 저장한다. 다른 저장이 끝나지 않아 보내지 않았으면 false. */
  save: (employeeId: number) => Promise<boolean>
}

const empty: Candidates = { candidates: [], recent_ids: [] }

/** 면접관 초대 창의 상태와 동작. 창마다 하나씩 만든다. */
export function createInviteStore({ postingId, save }: Options) {
  // 창을 닫거나 다시 연 뒤에 온 결과를 버리려고 번호를 매긴다
  let session = 0

  return createStore<InviteState>()((set, get) => ({
    loadState: 'loading',
    error: null,
    data: empty,
    query: '',
    highlight: null,

    async open() {
      const opened = ++session
      set({ loadState: 'loading', error: null, data: empty, query: '', highlight: null })
      try {
        const data = await getCandidates(postingId)
        if (opened === session) set({ loadState: 'ready', data })
      } catch (error) {
        if (opened !== session) return
        console.error(error)
        set({
          loadState: 'error',
          error: reason(error, '초대할 수 있는 사람을 불러오지 못했습니다. 창을 닫고 다시 열어 주세요'),
        })
      }
    },

    close() {
      session++
    },

    search(query) {
      set({ query, highlight: null, ...(get().loadState === 'ready' && { error: null }) })
    },

    async pressKey(key, isComposing) {
      if (isComposing) return
      const { data, query, highlight } = get()
      const { people } = searchCandidates(data, query)
      if (key === 'Enter') {
        const picked = highlight === null ? undefined : people[highlight]
        if (picked) await get().invite(picked.employee_id)
      } else if ((key === 'ArrowDown' || key === 'ArrowUp') && people.length > 0) {
        const step = key === 'ArrowDown' ? 1 : -1
        const from = highlight ?? (step === 1 ? -1 : people.length)
        set({ highlight: Math.min(Math.max(from + step, 0), people.length - 1) })
      }
    },

    async invite(employeeId) {
      const opened = session
      set({ error: null })
      try {
        if (!(await save(employeeId)) || opened !== session) return
        const { candidates, recent_ids } = get().data
        set({
          data: { candidates: candidates.filter((candidate) => candidate.employee_id !== employeeId), recent_ids },
          query: '',
          highlight: null,
        })
      } catch (error) {
        if (opened !== session) return
        console.error(error)
        set({ error: toErrorMessage(error) })
      }
    },
  }))
}

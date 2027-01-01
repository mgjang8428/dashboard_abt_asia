import { getPostingBody, getPostings, type PostingListItem } from '../../model/recruit/postingApi.ts'
import { emptyBoards, emptyView } from './boardActions.ts'
import type { BoardSync } from './boardSync.ts'
import { reason } from './errorReason.ts'
import type { RecruitState, Requests } from './recruitStore.ts'

/** 공고 목록, 펼치기, 공고 내용. */
export interface PostingSlice {
  listState: 'loading' | 'error' | 'ready'
  listError: string | null
  postings: PostingListItem[]
  /** 펼친 공고. 화면을 떠나도 남기고, 로그아웃하면 지운다. */
  expandedId: string | null
  /** 지원자를 볼 수 있는 공고에서 공고 내용을 열었는지. 볼 수 없는 공고는 펼치면 바로 보인다. */
  bodyOpen: boolean
  bodyState: 'idle' | 'loading' | 'error' | 'ready'
  bodyError: string | null
  bodyHtml: string | null
  /** 화면을 열 때 공고 목록, 모든 보드, 펼친 공고의 내용을 불러온다. 새로고침에도 쓴다. */
  open: () => Promise<void>
  /** 펼친 공고의 본문을 불러온다. 보여주지 않을 때는 부르지 않는다. */
  loadBody: () => Promise<void>
  /** 공고 내용을 열고 닫는다. */
  toggleBody: () => Promise<void>
  /** 공고를 펼치고 먼저 것은 접는다. 펼친 공고를 다시 고르면 접는다. */
  togglePosting: (postingId: string) => Promise<void>
  /** 그 공고를 펼치고 그 지원자의 상세를 연다. */
  showApplicant: (postingId: string, applicantId: number) => Promise<void>
}

type PostingActions = Pick<PostingSlice, 'open' | 'loadBody' | 'toggleBody' | 'togglePosting' | 'showApplicant'>

export const emptyBody = { bodyState: 'idle', bodyError: null, bodyHtml: null } as const

/** recruitStore의 공고 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createPostingActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: Requests,
  sync: BoardSync,
): PostingActions {
  return {
    async open() {
      const request = ++requests.list
      requests.body++
      set({ listState: 'loading', listError: null, postings: [], ...emptyBoards, ...emptyBody })
      // 목록과 동시에 요청한다. 목록이 먼저 보이게 기다리지 않는다
      const receiveBoards = sync.requestAll()
      try {
        const postings = await getPostings()
        if (request !== requests.list) return
        // 처음에는 모두 접어 둔다. 펼쳐 둔 공고가 목록에서 사라졌으면 접는다
        const kept = postings.some((posting) => posting.posting_id === get().expandedId)
        set({ listState: 'ready', postings, ...(!kept && { expandedId: null, bodyOpen: false }) })
      } catch (error) {
        if (request !== requests.list) return
        console.error(error)
        sync.cancel()
        set({ listState: 'error', listError: reason(error, '공고를 불러오지 못했습니다') })
        return
      }
      await Promise.all([receiveBoards(), get().loadBody()])
    },

    async loadBody() {
      const { postings, expandedId, bodyOpen } = get()
      const request = ++requests.body
      set(emptyBody)
      const posting = postings.find((item) => item.posting_id === expandedId)
      if (!posting || (posting.can_view_applicants && !bodyOpen)) return
      set({ bodyState: 'loading' })
      try {
        const bodyHtml = await getPostingBody(posting.posting_id)
        if (request !== requests.body) return
        set({ bodyState: 'ready', bodyHtml })
      } catch (error) {
        if (request !== requests.body) return
        console.error(error)
        set({ bodyState: 'error', bodyError: reason(error, '공고 내용을 불러오지 못했습니다') })
      }
    },

    async toggleBody() {
      set({ bodyOpen: !get().bodyOpen })
      await get().loadBody()
    },

    async togglePosting(postingId) {
      const collapse = postingId === get().expandedId
      set({ expandedId: collapse ? null : postingId, bodyOpen: false, ...emptyView })
      await Promise.all([get().loadBoard(), get().loadBody()])
    },

    async showApplicant(postingId, applicantId) {
      const opening = get().expandedId === postingId ? null : get().togglePosting(postingId)
      // 펼치면서 고른 지원자를 비우므로 펼친 뒤에 고른다
      set({ selectedId: applicantId })
      await opening
    },
  }
}

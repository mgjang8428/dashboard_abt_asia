import { ApiError } from '../../api/apiError.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'
import { toEditorText } from '../../model/recruit/formatHtml.ts'
import { getPostingBody, getPostings, savePostingBody, type PostingListItem } from '../../model/recruit/postingApi.ts'
import { bodyLength, MAX_BODY_LENGTH, normalizeBody } from '../../model/recruit/postingBody.ts'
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
  /** 지원자를 볼 수 있는 공고에서 공고 창이 열렸는지. 볼 수 없는 공고는 펼치면 본문이 바로 보인다. */
  bodyOpen: boolean
  bodyState: 'idle' | 'loading' | 'error' | 'ready'
  bodyError: string | null
  bodyHtml: string | null
  /** 수정 화면의 입력 내용. null이면 보기 화면이다. */
  editDraft: string | null
  /** 편집을 시작할 때 읽은 본문. */
  editOriginal: string
  savingBody: boolean
  saveError: string | null
  /** 공고 창 위에 띄운 확인 창. */
  asking: 'unsaved' | 'conflict' | null
  /** 저장이 겹쳤을 때 다시 읽은 본문. */
  latestBody: string
  /** 저장됐는지 모르는 채 실패한 본문들. */
  unconfirmedBodies: readonly string[]
  /** 화면을 열 때 공고 목록, 모든 보드, 펼친 공고의 내용을 불러온다. 새로고침에도 쓴다. */
  open: () => Promise<void>
  /** 펼친 공고의 본문을 불러온다. 보여주지 않을 때는 부르지 않는다. */
  loadBody: () => Promise<void>
  /** 공고 창을 열고 본문을 불러온다. */
  openBody: () => Promise<void>
  /** 공고 창을 닫는다. 고친 내용은 버린다. */
  closeBody: () => void
  /** 고친 것이 있으면 물어보고, 없으면 바로 닫는다. 저장하는 동안에는 닫지 않는다. */
  requestCloseBody: () => void
  startEdit: () => void
  changeDraft: (draft: string) => void
  saveBody: () => Promise<void>
  /** 확인 창을 닫고 수정 화면으로 돌아간다. */
  keepEditing: () => void
  /** 고친 내용을 버리고 다시 읽은 본문을 보기 화면에 보여준다. */
  showLatestBody: () => void
  /** 공고를 펼치고 먼저 것은 접는다. 펼친 공고를 다시 고르면 접는다. */
  togglePosting: (postingId: string) => Promise<void>
  /** 그 공고를 펼치고 그 지원자의 상세를 연다. */
  showApplicant: (postingId: string, applicantId: number) => Promise<void>
}

type PostingActions = Pick<
  PostingSlice,
  | 'open'
  | 'loadBody'
  | 'openBody'
  | 'closeBody'
  | 'requestCloseBody'
  | 'startEdit'
  | 'changeDraft'
  | 'saveBody'
  | 'keepEditing'
  | 'showLatestBody'
  | 'togglePosting'
  | 'showApplicant'
>

export const emptyEditor = {
  editDraft: null,
  editOriginal: '',
  savingBody: false,
  saveError: null,
  asking: null,
  latestBody: '',
  unconfirmedBodies: [],
} as const

export const emptyBody = { bodyState: 'idle', bodyError: null, bodyHtml: null, ...emptyEditor } as const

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

    async openBody() {
      set({ bodyOpen: true })
      await get().loadBody()
    },

    closeBody() {
      // 받는 중이던 응답은 버린다
      requests.body++
      set({ bodyOpen: false, ...emptyBody })
    },

    requestCloseBody() {
      const { editDraft, editOriginal, savingBody } = get()
      if (savingBody) return
      if (editDraft !== null) {
        // 저장된 본문과 같거나, 창이 정리해 보여준 그대로면 고치지 않은 것이다
        const draft = normalizeBody(editDraft)
        if (draft !== normalizeBody(editOriginal) && draft !== normalizeBody(toEditorText(editOriginal))) {
          set({ asking: 'unsaved' })
          return
        }
      }
      get().closeBody()
    },

    startEdit() {
      const { bodyHtml } = get()
      if (bodyHtml === null) return
      set({ ...emptyEditor, editDraft: toEditorText(bodyHtml), editOriginal: bodyHtml })
    },

    changeDraft(draft) {
      set({ editDraft: draft })
    },

    async saveBody() {
      const { expandedId, editDraft, editOriginal, savingBody } = get()
      if (savingBody || expandedId === null || editDraft === null || bodyLength(editDraft) > MAX_BODY_LENGTH) return
      const request = requests.body
      set({ savingBody: true, saveError: null })
      // 내가 저장한 것을 모르고 있었으면 그 본문에서 이어 한 번만 더 저장한다
      for (let original = editOriginal, retried = false; ; retried = true) {
        try {
          const bodyHtml = await savePostingBody(expandedId, editDraft, original)
          if (request !== requests.body) return
          set({ ...emptyEditor, bodyHtml })
          return
        } catch (error) {
          if (request !== requests.body) return
          console.error(error)
          // 겹친 저장도 400이라, 본문을 다시 읽어 그사이 바뀌었는지 본다
          if (error instanceof ApiError && error.status === 400) {
            const latest = await getPostingBody(expandedId).catch(() => null)
            if (request !== requests.body) return
            if (latest !== null && normalizeBody(latest) !== normalizeBody(original)) {
              const mine = get().unconfirmedBodies.some((body) => normalizeBody(body) === normalizeBody(latest))
              if (mine && !retried) {
                original = latest
                set({ editOriginal: latest })
                continue
              }
              set({ savingBody: false, asking: 'conflict', latestBody: latest })
              return
            }
          } else if (!(error instanceof ApiError) || error.status >= 500) {
            set({ unconfirmedBodies: [...get().unconfirmedBodies, editDraft] })
          }
          set({ savingBody: false, saveError: toErrorMessage(error) })
          return
        }
      }
    },

    keepEditing() {
      set({ asking: null })
    },

    showLatestBody() {
      const { latestBody } = get()
      set({ ...emptyEditor, bodyHtml: latestBody })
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

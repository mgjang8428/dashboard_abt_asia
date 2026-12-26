import { create } from 'zustand'
import { ApiError } from '../../api/apiError.ts'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import {
  createApplicant,
  deleteApplicant,
  moveStage,
  updateApplicant,
  updateMemo,
  type ApplicantProfile,
  type NewApplicant,
} from '../model/applicantApi.ts'
import { isMemoChanged } from '../model/applicantForm.ts'
import {
  applyMoves,
  countApplicants,
  insertApplicant,
  replaceApplicant,
  shiftCounts,
  type Moves,
} from '../model/board.ts'
import { cancelInvitation, createInvitation, type InterviewerList } from '../model/invitationApi.ts'
import {
  getBoard,
  getPostingBody,
  getPostings,
  type Applicant,
  type ApplicantStage,
  type Board,
  type PostingListItem,
} from '../model/postingApi.ts'
import { reason } from './errorReason.ts'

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
  /** 지원자를 볼 수 있는 공고에서 공고 내용을 열었는지. 볼 수 없는 공고는 펼치면 바로 보인다. */
  bodyOpen: boolean
  bodyState: 'idle' | 'loading' | 'error' | 'ready'
  bodyError: string | null
  bodyHtml: string | null
  /** 화면을 열 때 공고 목록과 펼친 공고의 내용을 불러온다. 새로고침에도 쓴다. */
  open: () => Promise<void>
  /** 펼친 공고의 보드를 불러온다. 볼 수 없는 공고면 부르지 않는다. */
  loadBoard: () => Promise<void>
  /** 펼친 공고의 본문을 불러온다. 보여주지 않을 때는 부르지 않는다. */
  loadBody: () => Promise<void>
  /** 공고 내용을 열고 닫는다. */
  toggleBody: () => Promise<void>
  /** 공고를 펼치고 먼저 것은 접는다. 펼친 공고를 다시 고르면 접는다. */
  togglePosting: (postingId: string) => Promise<void>
  /** 같은 카드를 다시 고르면 닫는다. */
  toggleApplicant: (applicantId: number) => void
  /** 지원자를 등록하고 보드와 공고 줄의 수를 고친다. 실패하면 에러를 던진다. */
  addApplicant: (applicant: NewApplicant) => Promise<void>
  /** 저장 중인 이동. 보드는 확정된 값을 두고 이것을 겹쳐 보여준다. */
  pendingMoves: Moves
  /** 옮기지 못한 이유. 보드를 다시 불러오면 지운다. */
  moveError: string | null
  /** 지원자를 옮긴다. 바로 옮겨 보이고, 실패하면 되돌린다. 저장 중인 지원자는 옮기지 않는다. */
  moveApplicant: (applicantId: number, stage: ApplicantStage) => Promise<void>
  /** 정보나 메모를 저장 중인 지원자 번호. 저장 중인 지원자는 옮기기를 포함해 다시 저장할 수 없다. */
  savingIds: number[]
  /** 지원자 번호마다 저장하지 않은 메모. 보드를 다시 불러오면 지운다. */
  memoDrafts: Record<number, string>
  /** 지원자 번호마다 메모를 저장하지 못한 이유. */
  memoErrors: Record<number, string>
  /** 지원자 정보를 고친다. 실패하면 에러를 던진다. */
  editApplicant: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
  changeMemo: (applicantId: number, value: string) => void
  /** 적은 메모를 저장한다. 실패하면 적은 값을 두고 이유를 보여준다. */
  saveMemo: (applicantId: number) => Promise<void>
  /** 지원자 번호마다 삭제하지 못한 이유. 보드를 다시 불러오면 지운다. */
  deleteErrors: Record<number, string>
  /** 지원자를 삭제하고 보드와 공고 줄의 수를 고친다. 실패하면 카드를 두고 이유를 보여준다. */
  removeApplicant: (applicantId: number) => Promise<void>
  /** 초대나 취소를 저장하는 중. 그동안 다시 초대하거나 취소할 수 없다. */
  savingInvitation: boolean
  /** 초대를 취소하지 못한 이유. 보드를 다시 불러오면 지운다. */
  cancelError: string | null
  /** 면접관을 초대하고 면접관만 바꾼다. 저장 중이라 보내지 않았으면 false, 실패하면 에러를 던진다. */
  inviteInterviewer: (postingId: string, employeeId: number) => Promise<boolean>
  /** 펼친 공고의 초대를 취소하고 면접관만 바꾼다. */
  cancelInterviewer: (invitationId: number) => Promise<void>
  /** 화면을 떠날 때 받아 둔 공고 목록과 지원자 정보를 지운다. 펼친 상태는 남긴다. */
  leave: () => void
  /** 펼친 상태까지 지운다. */
  reset: () => void
}

/** 그 공고 줄의 인원 수와 주황 개수를 지운다. */
function withoutCounts(postings: PostingListItem[], postingId: string): PostingListItem[] {
  return postings.map((posting) => {
    if (posting.posting_id !== postingId) return posting
    const { stage_counts: _counts, overdue_count: _overdue, ...rest } = posting
    return rest
  })
}

/** 그 공고 줄의 서류접수 인원을 하나 늘린다. */
function withNewDocument(postings: PostingListItem[], postingId: string): PostingListItem[] {
  return postings.map((posting) => {
    const counts = posting.stage_counts
    if (posting.posting_id !== postingId || !counts) return posting
    return { ...posting, stage_counts: { ...counts, DOCUMENT: counts.DOCUMENT + 1 } }
  })
}

/** 그 공고 줄의 인원 수와 주황 개수를 보드의 지원자로 다시 센다. */
function recount(postings: PostingListItem[], postingId: string, board: Board, moves: Moves): PostingListItem[] {
  return postings.map((posting) =>
    posting.posting_id === postingId
      ? { ...posting, ...countApplicants(applyMoves(board.applicants, moves)) }
      : posting,
  )
}

/** 그 공고 줄에서 한 명을 다른 단계로 옮겨 센다. */
function shiftRow(
  postings: PostingListItem[],
  postingId: string,
  from: ApplicantStage,
  to: ApplicantStage,
  overdue: number,
): PostingListItem[] {
  return postings.map((posting) => {
    const { stage_counts, overdue_count = 0 } = posting
    if (posting.posting_id !== postingId || !stage_counts) return posting
    return { ...posting, stage_counts: shiftCounts(stage_counts, from, to), overdue_count: overdue_count + overdue }
  })
}

function without<T>(record: Record<number, T>, applicantId: number): Record<number, T> {
  const { [applicantId]: _done, ...rest } = record
  return rest
}

const emptyBoard = {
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
const emptyBody = { bodyState: 'idle', bodyError: null, bodyHtml: null } as const

/** 채용 공고 화면의 상태와 동작. 화면을 떠나도 펼친 상태를 유지하려고 하나만 둔다. */
export const useRecruitStore = create<RecruitState>()((set, get) => {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let listRequest = 0
  let boardRequest = 0
  let bodyRequest = 0

  /** 초대나 취소의 결과를 그 공고의 보드에 넣는다. 보드는 다시 부르지 않는다. */
  function showInterviewers(postingId: string, { interviewers, invitations }: InterviewerList) {
    const { board, boardState, expandedId } = get()
    if (expandedId !== postingId) return
    if (board?.invitations) set({ board: { ...board, interviewers, invitations } })
    // 저장하기 전에 읽기 시작한 보드는 옛 값일 수 있어 다시 읽는다
    else if (boardState === 'loading') void get().loadBoard()
  }

  /** 그 지원자를 저장하는 중인지. */
  function isSaving(applicantId: number): boolean {
    return applicantId in get().pendingMoves || get().savingIds.includes(applicantId)
  }

  /** 저장하는 동안 그 지원자의 다른 저장을 막는다. */
  async function whileSaving(applicantId: number, save: () => Promise<void>) {
    set({ savingIds: [...get().savingIds, applicantId] })
    try {
      await save()
    } finally {
      set({ savingIds: get().savingIds.filter((id) => id !== applicantId) })
    }
  }

  /**
   * 서버가 돌려준 지원자를 저장을 시작한 보드에 넣고 공고 줄의 수를 다시 센다.
   * shown은 저장을 시작할 때의 보드 요청 번호이고, done은 보드와 함께 한 번에 바꿀 상태다.
   */
  async function showSaved(postingId: string, shown: number, saved: Applicant, done: Partial<RecruitState> = {}) {
    const { board, postings } = get()
    const pendingMoves = done.pendingMoves ?? get().pendingMoves
    if (shown === boardRequest && board) {
      const updated = { ...board, applicants: replaceApplicant(board.applicants, saved) }
      set({ ...done, board: updated, postings: recount(postings, postingId, updated, pendingMoves) })
      return
    }
    set(done)
    // 그 사이 같은 공고의 보드를 다시 불러왔으면 늦은 결과를 넣지 않고 한 번 더 받아 맞춘다
    if (get().expandedId !== postingId) return
    await reloadAndRecount(postingId)
  }

  /**
   * 삭제한 지원자를 삭제를 시작한 보드에서 빼고 공고 줄의 수를 맞춘다.
   * list와 shown은 삭제를 시작할 때의 목록과 보드 요청 번호다.
   */
  async function showRemoved(postingId: string, list: number, shown: number, removed: Applicant) {
    const { board, postings, expandedId, selectedId, pendingMoves, memoDrafts, memoErrors } = get()
    const id = removed.applicant_id
    if (shown === boardRequest && board) {
      const updated = { ...board, applicants: board.applicants.filter((item) => item.applicant_id !== id) }
      set({
        board: updated,
        postings: recount(postings, postingId, updated, pendingMoves),
        memoDrafts: without(memoDrafts, id),
        memoErrors: without(memoErrors, id),
        ...(selectedId === id && { selectedId: null }),
      })
      return
    }
    if (expandedId !== postingId) {
      // 새 보드는 두고 원래 공고 줄에서만 뺀다. 불합격은 세지 않는 단계라 지금 단계의 수만 준다
      const overdue = removed.is_overdue ? -1 : 0
      if (list === listRequest) set({ postings: shiftRow(postings, postingId, removed.stage, 'REJECTED', overdue) })
      return
    }
    // 같은 공고의 보드를 다시 불러왔으면 삭제한 지원자가 남지 않게 한 번 더 받는다
    await reloadAndRecount(postingId)
  }

  /** 펼친 공고의 보드를 다시 받아 공고 줄의 수를 맞춘다. */
  async function reloadAndRecount(postingId: string) {
    await get().loadBoard()
    const { expandedId, board, postings, pendingMoves } = get()
    if (expandedId === postingId && board) set({ postings: recount(postings, postingId, board, pendingMoves) })
  }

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
    ...emptyBoard,
    ...emptyBody,

    async open() {
      const request = ++listRequest
      boardRequest++
      bodyRequest++
      set({ listState: 'loading', listError: null, postings: [], ...emptyBoard, ...emptyBody })
      try {
        const postings = await getPostings()
        if (request !== listRequest) return
        const { expandedId, collapsedAll } = get()
        const first = postings.find((posting) => posting.can_view_applicants)
        // 처음에는 볼 수 있는 맨 위 공고를 펼치고, 없으면 모두 접어 둔다
        const opened = collapsedAll ? undefined : (postings.find((posting) => posting.posting_id === expandedId) ?? first)
        const openedId = opened?.posting_id ?? null
        set({ listState: 'ready', postings, expandedId: openedId, ...(openedId !== expandedId && { bodyOpen: false }) })
      } catch (error) {
        if (request !== listRequest) return
        console.error(error)
        set({ listState: 'error', listError: reason(error, '공고를 불러오지 못했습니다') })
        return
      }
      await Promise.all([get().loadBoard(), get().loadBody()])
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

    async loadBody() {
      const { postings, expandedId, bodyOpen } = get()
      const request = ++bodyRequest
      set(emptyBody)
      const posting = postings.find((item) => item.posting_id === expandedId)
      if (!posting || (posting.can_view_applicants && !bodyOpen)) return
      set({ bodyState: 'loading' })
      try {
        const bodyHtml = await getPostingBody(posting.posting_id)
        if (request !== bodyRequest) return
        set({ bodyState: 'ready', bodyHtml })
      } catch (error) {
        if (request !== bodyRequest) return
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
      set({ expandedId: collapse ? null : postingId, collapsedAll: collapse, bodyOpen: false })
      await Promise.all([get().loadBoard(), get().loadBody()])
    },

    toggleApplicant(applicantId) {
      set({ selectedId: get().selectedId === applicantId ? null : applicantId })
    },

    async addApplicant(input) {
      const list = listRequest
      const shown = boardRequest
      const added = await createApplicant(input)
      // 그 사이 목록을 다시 불러왔거나 화면을 떠났으면 넣지 않는다
      if (list !== listRequest) return
      const { board, postings, expandedId } = get()
      if (shown === boardRequest && board) {
        const updated = { ...board, applicants: insertApplicant(board.applicants, added) }
        set({ board: updated, postings: recount(postings, input.posting_id, updated, get().pendingMoves) })
      } else if (expandedId !== input.posting_id) {
        // 다른 공고를 펼쳤으면 새 보드는 두고 원래 공고 줄만 고친다
        set({ postings: withNewDocument(postings, input.posting_id) })
      }
    },

    async moveApplicant(applicantId, stage) {
      const { board, postings, expandedId: postingId, pendingMoves } = get()
      const applicant = board?.applicants.find((item) => item.applicant_id === applicantId)
      if (!applicant || !postingId || isSaving(applicantId) || applicant.stage === stage) return

      const list = listRequest
      const shown = boardRequest
      const from = applicant.stage
      const overdue = applicant.is_overdue ? 1 : 0
      set({
        pendingMoves: { ...pendingMoves, [applicantId]: stage },
        moveError: null,
        postings: shiftRow(postings, postingId, from, stage, -overdue),
      })

      try {
        const saved = await moveStage({ applicant_id: applicantId, updated_at: applicant.updated_at ?? '', stage })
        await showSaved(postingId, shown, saved, { pendingMoves: without(get().pendingMoves, applicantId) })
      } catch (error) {
        console.error(error)
        const current = get()
        const moves = without(current.pendingMoves, applicantId)
        const showing = current.expandedId === postingId
        let restored = current.postings
        if (showing && current.board) restored = recount(restored, postingId, current.board, moves)
        else if (list === listRequest) restored = shiftRow(restored, postingId, stage, from, overdue)
        set({
          pendingMoves: moves,
          postings: restored,
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          ...(showing &&
            list === listRequest && {
              moveError: `${applicant.name}: ${reason(error, '옮기지 못했습니다. 다시 시도해 주세요')}`,
            }),
        })
      }
    },

    async editApplicant(applicantId, updatedAt, changes) {
      const postingId = get().expandedId
      if (!postingId || isSaving(applicantId)) throw new Error('저장 중인 지원자입니다')
      const shown = boardRequest
      await whileSaving(applicantId, async () => {
        const saved = await updateApplicant({ ...changes, applicant_id: applicantId, updated_at: updatedAt })
        await showSaved(postingId, shown, saved)
      })
    },

    changeMemo(applicantId, value) {
      set({
        memoDrafts: { ...get().memoDrafts, [applicantId]: value },
        memoErrors: without(get().memoErrors, applicantId),
      })
    },

    async saveMemo(applicantId) {
      const { board, expandedId: postingId, memoDrafts } = get()
      const applicant = board?.applicants.find((item) => item.applicant_id === applicantId)
      const draft = memoDrafts[applicantId]
      if (!applicant || !postingId || draft === undefined || isSaving(applicantId)) return
      if (!isMemoChanged(draft, applicant.memo ?? '')) return

      const list = listRequest
      const shown = boardRequest
      set({ memoErrors: without(get().memoErrors, applicantId) })
      await whileSaving(applicantId, async () => {
        try {
          const saved = await updateMemo({
            applicant_id: applicantId,
            updated_at: applicant.updated_at ?? '',
            memo: draft.trim(),
          })
          await showSaved(postingId, shown, saved, { memoDrafts: without(get().memoDrafts, applicantId) })
        } catch (error) {
          console.error(error)
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          if (list !== listRequest || get().expandedId !== postingId) return
          set({
            memoErrors: {
              ...get().memoErrors,
              [applicantId]: reason(error, '저장하지 못했습니다. 다시 시도해 주세요'),
            },
          })
        }
      })
    },

    async removeApplicant(applicantId) {
      const { board, expandedId: postingId } = get()
      const applicant = board?.applicants.find((item) => item.applicant_id === applicantId)
      if (!applicant || !postingId || isSaving(applicantId)) return

      const list = listRequest
      const shown = boardRequest
      set({ deleteErrors: without(get().deleteErrors, applicantId) })
      await whileSaving(applicantId, async () => {
        try {
          await deleteApplicant(applicantId, applicant.updated_at ?? '')
          await showRemoved(postingId, list, shown, applicant)
        } catch (error) {
          console.error(error)
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          if (list !== listRequest || get().expandedId !== postingId) return
          set({
            deleteErrors: {
              ...get().deleteErrors,
              [applicantId]: reason(error, '삭제하지 못했습니다. 다시 시도해 주세요'),
            },
          })
        }
      })
    },

    async inviteInterviewer(postingId, employeeId) {
      if (get().savingInvitation) return false
      set({ savingInvitation: true, cancelError: null })
      try {
        showInterviewers(postingId, await createInvitation(postingId, employeeId))
        return true
      } finally {
        set({ savingInvitation: false })
      }
    },

    async cancelInterviewer(invitationId) {
      const { expandedId: postingId, savingInvitation } = get()
      if (!postingId || savingInvitation) return
      const list = listRequest
      set({ savingInvitation: true, cancelError: null })
      try {
        showInterviewers(postingId, await cancelInvitation(invitationId))
      } catch (error) {
        console.error(error)
        if (list === listRequest && get().expandedId === postingId) {
          set({ cancelError: reason(error, '초대를 취소하지 못했습니다. 다시 시도해 주세요') })
        }
      } finally {
        set({ savingInvitation: false })
      }
    },

    leave() {
      listRequest++
      boardRequest++
      bodyRequest++
      set({ listState: 'loading', listError: null, postings: [], bodyOpen: false, ...emptyBoard, ...emptyBody })
    },

    reset() {
      get().leave()
      set({ expandedId: null, collapsedAll: false, pendingMoves: {}, savingIds: [], savingInvitation: false })
    },
  }
})

// 로그아웃하거나 세션이 끝나면 다음에 로그인한 사람에게 남지 않게 지운다
useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'loggedIn' && state.status !== 'loggedIn') {
    useRecruitStore.getState().reset()
  }
})

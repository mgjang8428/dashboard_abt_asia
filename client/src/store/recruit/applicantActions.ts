import {
  createApplicant,
  deleteApplicant,
  moveStage,
  updateApplicant,
  updateMemo,
} from '../../model/recruit/applicantApi.ts'
import { isMemoChanged } from '../../model/recruit/applicantForm.ts'
import { insertApplicant, recount, replaceApplicant, shiftRow, withNewDocument } from '../../model/recruit/board.ts'
import type { Applicant } from '../../model/recruit/postingApi.ts'
import { reason } from './errorReason.ts'
import type { RecruitState } from './recruitStore.ts'

type ApplicantActions = Pick<
  RecruitState,
  'addApplicant' | 'moveApplicant' | 'editApplicant' | 'changeMemo' | 'cancelMemo' | 'saveMemo' | 'removeApplicant'
>

/** 가장 최근의 요청 번호. 부를 때마다 store의 지금 값을 읽는다. */
interface LatestRequests {
  list: () => number
  board: () => number
}

function without<T>(record: Record<number, T>, applicantId: number): Record<number, T> {
  const { [applicantId]: _done, ...rest } = record
  return rest
}

/** recruitStore의 지원자 저장 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createApplicantActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: LatestRequests,
): ApplicantActions {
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
    if (shown === requests.board() && board) {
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
    if (shown === requests.board() && board) {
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
      if (list === requests.list()) set({ postings: shiftRow(postings, postingId, removed.stage, 'REJECTED', overdue) })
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
    async addApplicant(input) {
      const list = requests.list()
      const shown = requests.board()
      const added = await createApplicant(input)
      // 그 사이 목록을 다시 불러왔거나 화면을 떠났으면 넣지 않는다
      if (list !== requests.list()) return
      const { board, postings, expandedId } = get()
      if (shown === requests.board() && board) {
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

      const list = requests.list()
      const shown = requests.board()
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
        else if (list === requests.list()) restored = shiftRow(restored, postingId, stage, from, overdue)
        set({
          pendingMoves: moves,
          postings: restored,
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          ...(showing &&
            list === requests.list() && {
              moveError: `${applicant.name}: ${reason(error, '옮기지 못했습니다. 다시 시도해 주세요')}`,
            }),
        })
      }
    },

    async editApplicant(applicantId, updatedAt, changes) {
      const postingId = get().expandedId
      if (!postingId || isSaving(applicantId)) throw new Error('저장 중인 지원자입니다')
      const shown = requests.board()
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

    cancelMemo(applicantId) {
      if (isSaving(applicantId)) return
      set({
        memoDrafts: without(get().memoDrafts, applicantId),
        memoErrors: without(get().memoErrors, applicantId),
      })
    },

    async saveMemo(applicantId) {
      const { board, expandedId: postingId, memoDrafts } = get()
      const applicant = board?.applicants.find((item) => item.applicant_id === applicantId)
      const draft = memoDrafts[applicantId]
      if (!applicant || !postingId || draft === undefined || isSaving(applicantId)) return
      if (!isMemoChanged(draft, applicant.memo ?? '')) return

      const list = requests.list()
      const shown = requests.board()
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
          if (list !== requests.list() || get().expandedId !== postingId) return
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

      const list = requests.list()
      const shown = requests.board()
      set({ deleteErrors: without(get().deleteErrors, applicantId) })
      await whileSaving(applicantId, async () => {
        try {
          await deleteApplicant(applicantId, applicant.updated_at ?? '')
          await showRemoved(postingId, list, shown, applicant)
        } catch (error) {
          console.error(error)
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          if (list !== requests.list() || get().expandedId !== postingId) return
          set({
            deleteErrors: {
              ...get().deleteErrors,
              [applicantId]: reason(error, '삭제하지 못했습니다. 다시 시도해 주세요'),
            },
          })
        }
      })
    },
  }
}

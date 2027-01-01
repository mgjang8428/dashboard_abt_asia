import {
  createApplicant,
  deleteApplicant,
  moveStage,
  recommendApplicant,
  updateApplicant,
  updateMemo,
  type ApplicantProfile,
  type NewApplicant,
} from '../../model/recruit/applicantApi.ts'
import { isMemoChanged } from '../../model/recruit/applicantForm.ts'
import { recount, replaceApplicant, shiftRow, type Moves } from '../../model/recruit/board.ts'
import type { Applicant, ApplicantStage, Board } from '../../model/recruit/postingApi.ts'
import { selectBoard, without } from './boardActions.ts'
import type { BoardSync } from './boardSync.ts'
import { reason } from './errorReason.ts'
import type { RecruitState, Requests } from './recruitStore.ts'

/** 지원자 등록, 옮기기, 수정, 메모, 삭제. */
export interface ApplicantSlice {
  /** 지원자를 등록하고 보드와 공고 줄의 수를 고친다. 실패하면 에러를 던진다. */
  addApplicant: (applicant: NewApplicant) => Promise<void>
  /** 지난 지원자를 공고에 추가하는 중. 그동안은 다시 추가하지 않는다. */
  recommending: boolean
  /** 지난 지원자를 그 공고의 서류 접수에 새 카드로 추가한다. 실패하면 에러를 던진다. */
  recommendApplicant: (applicantId: number, postingId: string) => Promise<void>
  /** 저장 중인 이동. 보드는 확정된 값을 두고 이것을 겹쳐 보여준다. */
  pendingMoves: Moves
  /** 옮기지 못한 이유. 다른 공고를 펼치면 지운다. */
  moveError: string | null
  /** 지원자를 옮긴다. 바로 옮겨 보이고, 실패하면 되돌린다. 저장 중인 지원자는 옮기지 않는다. */
  moveApplicant: (applicantId: number, stage: ApplicantStage) => Promise<void>
  /** 정보나 메모를 저장 중인 지원자 번호. 저장 중인 지원자는 옮기기를 포함해 다시 저장할 수 없다. */
  savingIds: number[]
  /** 지원자 번호마다 저장하지 않은 메모. 다른 공고를 펼치면 지운다. */
  memoDrafts: Record<number, string>
  /** 지원자 번호마다 메모를 저장하지 못한 이유. */
  memoErrors: Record<number, string>
  /** 지원자 정보를 고친다. 실패하면 에러를 던진다. */
  editApplicant: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
  changeMemo: (applicantId: number, value: string) => void
  /** 저장하지 않은 메모와 이유를 버린다. 저장 중이면 그대로 둔다. */
  cancelMemo: (applicantId: number) => void
  /** 적은 메모를 저장한다. 실패하면 적은 값을 두고 이유를 보여준다. */
  saveMemo: (applicantId: number) => Promise<void>
  /** 지원자 번호마다 삭제하지 못한 이유. 다른 공고를 펼치면 지운다. */
  deleteErrors: Record<number, string>
  /** 지원자를 삭제하고 보드와 공고 줄의 수를 고친다. 실패하면 카드를 두고 이유를 보여준다. */
  removeApplicant: (applicantId: number) => Promise<void>
}

type ApplicantActions = Pick<
  ApplicantSlice,
  'addApplicant' | 'recommendApplicant' | 'moveApplicant' | 'editApplicant' | 'changeMemo' | 'cancelMemo' | 'saveMemo' | 'removeApplicant'
>

/** 저장한 지원자를 보드에 넣는다. 이미 있으면 바꾼다. */
const withApplicant = (saved: Applicant) => (board: Board) => ({
  ...board,
  applicants: replaceApplicant(board.applicants, saved),
})

/** recruitStore의 지원자 저장 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createApplicantActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: Requests,
  sync: BoardSync,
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

  return {
    async addApplicant(input) {
      const save = sync.beginSave(input.posting_id)
      try {
        save.apply(withApplicant(await createApplicant(input)))
      } finally {
        await save.end()
      }
    },

    async recommendApplicant(applicantId, postingId) {
      if (get().recommending) return
      set({ recommending: true })
      const save = sync.beginSave(postingId)
      try {
        save.apply(withApplicant(await recommendApplicant({ applicant_id: applicantId, posting_id: postingId })))
      } finally {
        await save.end()
        set({ recommending: false })
      }
    },

    async moveApplicant(applicantId, stage) {
      const { postings, expandedId: postingId, pendingMoves } = get()
      const applicant = selectBoard(get())?.applicants.find((item) => item.applicant_id === applicantId)
      if (!applicant || !postingId || isSaving(applicantId) || applicant.stage === stage) return

      const list = requests.list
      const save = sync.beginSave(postingId)
      const from = applicant.stage
      const overdue = applicant.is_overdue ? 1 : 0
      set({
        pendingMoves: { ...pendingMoves, [applicantId]: stage },
        moveError: null,
        postings: shiftRow(postings, postingId, from, stage, -overdue),
      })

      try {
        const saved = await moveStage({ applicant_id: applicantId, updated_at: applicant.updated_at ?? '', stage })
        set({ pendingMoves: without(get().pendingMoves, applicantId) })
        save.apply(withApplicant(saved))
      } catch (error) {
        console.error(error)
        const current = get()
        const moves = without(current.pendingMoves, applicantId)
        const board = current.boards[postingId]
        let restored = current.postings
        if (board) restored = recount(restored, postingId, board, moves)
        else if (list === requests.list) restored = shiftRow(restored, postingId, stage, from, overdue)
        set({
          pendingMoves: moves,
          postings: restored,
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          ...(current.expandedId === postingId &&
            list === requests.list && {
              moveError: `${applicant.name}: ${reason(error, '옮기지 못했습니다. 다시 시도해 주세요')}`,
            }),
        })
      } finally {
        await save.end()
      }
    },

    async editApplicant(applicantId, updatedAt, changes) {
      const postingId = get().expandedId
      if (!postingId || isSaving(applicantId)) throw new Error('저장 중인 지원자입니다')
      const save = sync.beginSave(postingId)
      await whileSaving(applicantId, async () => {
        try {
          const saved = await updateApplicant({ ...changes, applicant_id: applicantId, updated_at: updatedAt })
          save.apply(withApplicant(saved))
        } finally {
          await save.end()
        }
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
      const { expandedId: postingId, memoDrafts } = get()
      const applicant = selectBoard(get())?.applicants.find((item) => item.applicant_id === applicantId)
      const draft = memoDrafts[applicantId]
      if (!applicant || !postingId || draft === undefined || isSaving(applicantId)) return
      if (!isMemoChanged(draft, applicant.memo ?? '')) return

      const list = requests.list
      const save = sync.beginSave(postingId)
      set({ memoErrors: without(get().memoErrors, applicantId) })
      await whileSaving(applicantId, async () => {
        try {
          const saved = await updateMemo({
            applicant_id: applicantId,
            updated_at: applicant.updated_at ?? '',
            memo: draft.trim(),
          })
          set({ memoDrafts: without(get().memoDrafts, applicantId) })
          save.apply(withApplicant(saved))
        } catch (error) {
          console.error(error)
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          if (list !== requests.list || get().expandedId !== postingId) return
          set({
            memoErrors: {
              ...get().memoErrors,
              [applicantId]: reason(error, '저장하지 못했습니다. 다시 시도해 주세요'),
            },
          })
        } finally {
          await save.end()
        }
      })
    },

    async removeApplicant(applicantId) {
      const postingId = get().expandedId
      const applicant = selectBoard(get())?.applicants.find((item) => item.applicant_id === applicantId)
      if (!applicant || !postingId || isSaving(applicantId)) return

      const list = requests.list
      const save = sync.beginSave(postingId)
      set({ deleteErrors: without(get().deleteErrors, applicantId) })
      await whileSaving(applicantId, async () => {
        try {
          await deleteApplicant(applicantId, applicant.updated_at ?? '')
          const { memoDrafts, memoErrors, selectedId } = get()
          set({
            memoDrafts: without(memoDrafts, applicantId),
            memoErrors: without(memoErrors, applicantId),
            ...(selectedId === applicantId && { selectedId: null }),
          })
          save.apply((board) => ({
            ...board,
            applicants: board.applicants.filter((item) => item.applicant_id !== applicantId),
          }))
        } catch (error) {
          console.error(error)
          // 다른 공고를 보고 있으면 이유를 보여주지 않는다
          if (list !== requests.list || get().expandedId !== postingId) return
          set({
            deleteErrors: {
              ...get().deleteErrors,
              [applicantId]: reason(error, '삭제하지 못했습니다. 다시 시도해 주세요'),
            },
          })
        } finally {
          await save.end()
        }
      })
    },
  }
}

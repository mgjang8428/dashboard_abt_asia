import type { Board } from '../../model/recruit/postingApi.ts'
import type { BoardSync } from './boardSync.ts'
import type { RecruitState } from './recruitStore.ts'

/** 보드를 받지 못한 이유. forbidden: 볼 권한이 없음 */
export interface BoardFailure {
  state: 'error' | 'forbidden'
  message: string
}

/** 공고별로 받아 둔 보드와 고른 카드. */
export interface BoardSlice {
  /** 공고마다 받아 둔 보드. 메모리에만 둔다. */
  boards: Record<string, Board>
  /** 공고마다 마지막으로 받지 못한 이유. 보드가 남아 있으면 최신이 아니라는 뜻이다. */
  boardFailures: Record<string, BoardFailure>
  /** 상세 패널에 보여줄 지원자. */
  selectedId: number | null
  /** 정보 수정 창이 열려 있는지. 그동안은 새로 받은 보드로 바꾸지 않는다. */
  editOpen: boolean
  /** 펼친 공고의 보드를 받는다. 볼 수 없는 공고면 부르지 않는다. */
  loadBoard: () => Promise<void>
  /** 받지 못한 공고가 있으면 모든 보드를 받는다. 실패하면 에러를 던진다. */
  loadAllBoards: () => Promise<void>
  /** 같은 카드를 다시 고르면 닫는다. */
  toggleApplicant: (applicantId: number) => void
  setEditOpen: (open: boolean) => void
}

type BoardActions = Pick<BoardSlice, 'loadBoard' | 'loadAllBoards' | 'toggleApplicant' | 'setEditOpen'>

/** 다른 공고를 펼치거나 접으면 지우는 상태. */
export const emptyView = {
  selectedId: null,
  moveError: null,
  memoDrafts: {} as Record<number, string>,
  memoErrors: {} as Record<number, string>,
  deleteErrors: {} as Record<number, string>,
} as const

/** 화면을 떠나거나 새로고침하면 지우는 상태. */
export const emptyBoards = {
  ...emptyView,
  boards: {} as Record<string, Board>,
  boardFailures: {} as Record<string, BoardFailure>,
}

export function without<T>(record: Record<string, T>, key: string | number): Record<string, T> {
  const { [key]: _removed, ...rest } = record
  return rest
}

/** 펼친 공고의 보드. 받아 둔 것이 없으면 null. */
export function selectBoard({ boards, expandedId }: RecruitState): Board | null {
  return expandedId === null ? null : (boards[expandedId] ?? null)
}

/** 볼 수 있는 모든 공고의 보드를 받아 두었는지. */
export function selectHasAllBoards({ postings, boards }: RecruitState): boolean {
  return postings.every((posting) => !posting.can_view_applicants || posting.posting_id in boards)
}

/** 펼친 공고의 보드를 받지 못한 이유. */
export function selectBoardFailure({ boardFailures, expandedId }: RecruitState): BoardFailure | null {
  return expandedId === null ? null : (boardFailures[expandedId] ?? null)
}

/** idle: 보여줄 보드가 없는 공고 */
export function selectBoardState(state: RecruitState): 'idle' | 'loading' | 'error' | 'forbidden' | 'ready' {
  const posting = state.postings.find((item) => item.posting_id === state.expandedId)
  if (!posting?.can_view_applicants) return 'idle'
  if (selectBoard(state)) return 'ready'
  return selectBoardFailure(state)?.state ?? 'loading'
}

/** recruitStore의 보드 동작. 상태는 store에 있고, 여기서는 바꾸기만 한다. */
export function createBoardActions(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  sync: BoardSync,
): BoardActions {
  return {
    loadBoard: () => sync.loadExpanded(),
    loadAllBoards: () => sync.loadAll(),

    toggleApplicant(applicantId) {
      set({ selectedId: get().selectedId === applicantId ? null : applicantId })
    },

    setEditOpen(open) {
      set({ editOpen: open })
    },
  }
}

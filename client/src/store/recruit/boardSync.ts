import { ApiError } from '../../api/apiError.ts'
import { recount, withoutCounts } from '../../model/recruit/board.ts'
import { getBoard, getBoards, type Board } from '../../model/recruit/postingApi.ts'
import { emptyView, selectHasAllBoards, without, type BoardFailure } from './boardActions.ts'
import { reason } from './errorReason.ts'
import type { RecruitState, Requests } from './recruitStore.ts'

/** 저장 하나. 시작할 때 만들고, 끝나면 반드시 end를 부른다. */
export interface Save {
  /** 저장 결과를 받아 둔 그 공고의 보드에 넣고 공고 줄의 수를 다시 센다. 로그아웃했으면 버린다. */
  apply: (change: (board: Board) => Board) => void
  /** 새로고침했거나 결과를 넣을 보드가 없었으면, 그 공고의 저장이 모두 끝난 뒤 한 번 더 받는다. */
  end: () => Promise<void>
}

export type BoardSync = ReturnType<typeof createBoardSync>

/** 받아 둔 보드를 server의 것과 맞춘다. 요청의 진행 상태는 화면에 쓰지 않아 여기에 둔다. */
export function createBoardSync(
  set: (partial: Partial<RecruitState>) => void,
  get: () => RecruitState,
  requests: Requests,
) {
  /** 받는 중인 한꺼번에 받기. 없으면 null. */
  let bulk: Promise<unknown> | null = null
  /** 공고마다 받는 중인 요청. 여기서 빠진 요청의 응답은 버린다. */
  const fetching = new Map<string, Promise<void>>()
  /** 저장을 시작하거나 끝낼 때마다 늘린다. 요청을 보낸 뒤에 저장했는지 비교한다. */
  let sequence = 0
  const lastSaved = new Map<string, number>()
  /** 공고마다 끝나지 않은 저장의 수와, 보드를 다시 받아야 하는지. */
  let saves = new Map<string, { count: number; stale: boolean }>()

  function isViewable(postingId: string): boolean {
    return get().postings.some((item) => item.posting_id === postingId && item.can_view_applicants)
  }

  /** 보드를 넣고 공고 줄의 수를 다시 센 상태. */
  function withBoard(postingId: string, board: Board): Partial<RecruitState> {
    const { boards, postings, pendingMoves } = get()
    return { boards: { ...boards, [postingId]: board }, postings: recount(postings, postingId, board, pendingMoves) }
  }

  /** 새 보드를 넣는다. 고른 지원자가 없어졌으면 상세를 닫는다. */
  function put(postingId: string, board: Board) {
    const { boardFailures, expandedId, selectedId } = get()
    const gone = postingId === expandedId && !board.applicants.some((item) => item.applicant_id === selectedId)
    set({
      ...withBoard(postingId, board),
      boardFailures: without(boardFailures, postingId),
      ...(gone && { selectedId: null }),
    })
  }

  /** 받은 보드를 쓸지 정한다. sent는 요청을 보낼 때의 번호다. */
  function receive(postingId: string, board: Board, sent: number) {
    if (!isViewable(postingId)) return
    const { boards, boardFailures, expandedId, editOpen, memoDrafts } = get()
    const saving = (saves.get(postingId)?.count ?? 0) > 0
    const savedSince = (lastSaved.get(postingId) ?? 0) > sent
    if (boards[postingId]) {
      // 저장한 것이나 적던 내용을 잃지 않게 보던 것을 둔다
      const writing = postingId === expandedId && (editOpen || Object.keys(memoDrafts).length > 0)
      if (saving || savedSince || writing) set({ boardFailures: without(boardFailures, postingId) })
      else put(postingId, board)
      return
    }
    // 보여주던 것이 없으면 저장 중이어도 일단 보여준다. 이미 끝난 저장이 빠졌을 수 있으면 다시 받는다
    if (saving || !savedSince) put(postingId, board)
    else if (postingId === expandedId) void fetchBoard(postingId)
  }

  function fail(postingId: string, error: unknown): Promise<void> | undefined {
    console.error(error)
    const status = error instanceof ApiError ? error.status : 0
    const failure: BoardFailure = {
      state: status === 403 ? 'forbidden' : 'error',
      message: reason(error, '지원자를 불러오지 못했습니다'),
    }
    const { boards, boardFailures, postings, expandedId } = get()
    if (status === 403) {
      // 먼저 보낸 요청의 응답이 지운 것을 되살리지 않게 함께 버린다
      cancel()
      set({
        ...emptyView,
        boards: {},
        boardFailures: { [postingId]: failure },
        postings: withoutCounts(postings, postingId),
      })
      return expandedId === postingId ? undefined : loadExpanded()
    }
    set({
      boardFailures: { ...boardFailures, [postingId]: failure },
      // 400은 삭제된 공고다
      ...(status === 400 && { boards: without(boards, postingId) }),
      ...(status === 400 && expandedId === postingId && emptyView),
    })
  }

  /** 공고 하나의 보드를 받는다. 이미 받는 중이면 또 부르지 않는다. */
  function fetchBoard(postingId: string): Promise<void> {
    const running = fetching.get(postingId)
    if (running) return running
    const sent = sequence
    /** 버려진 요청이 아니면 받는 중인 목록에서 빼고 true. */
    const settle = () => fetching.get(postingId) === request && fetching.delete(postingId)
    const request: Promise<void> = getBoard(postingId).then(
      (board) => {
        if (settle()) receive(postingId, board, sent)
      },
      (error: unknown) => (settle() ? fail(postingId, error) : undefined),
    )
    fetching.set(postingId, request)
    return request
  }

  /** 펼친 공고의 보드를 받는다. 받아 둔 것이 없고 한꺼번에 받는 중이면 그 응답을 기다린다. */
  async function loadExpanded(): Promise<void> {
    const { expandedId, boards, boardFailures } = get()
    if (expandedId === null || !isViewable(expandedId)) return
    if (!boards[expandedId]) {
      set({ boardFailures: without(boardFailures, expandedId) })
      if (bulk) return
    }
    await fetchBoard(expandedId)
  }

  /** 받는 중인 것의 응답을 모두 버린다. */
  function cancel() {
    bulk = null
    fetching.clear()
  }

  /** 받지 못한 공고가 있으면 모든 보드를 한 번 더 받는다. 실패하면 에러를 던진다. */
  async function loadAll(): Promise<void> {
    const { list } = requests
    await bulk
    if (list !== requests.list || selectHasAllBoards(get())) return
    const sent = sequence
    const boards = await getBoards()
    if (list !== requests.list) return
    for (const board of boards) receive(board.posting.posting_id, board, sent)
    // 요청한 뒤의 저장 때문에 담지 않은 보드가 있으면 다시 받는다
    const skipped = boards.some(({ posting }) => isViewable(posting.posting_id) && !get().boards[posting.posting_id])
    if (skipped) await loadAll()
  }

  return {
    cancel,
    loadExpanded,
    loadAll,

    /** 로그아웃하면 끝나지 않은 저장도 잊는다. 그 저장의 결과는 담지 않는다. */
    reset() {
      saves = new Map()
    },

    /** 모든 보드를 요청한다. 돌려준 함수는 공고 목록을 받은 뒤에 불러 응답을 담는다. */
    requestAll(): () => Promise<void> {
      cancel()
      const sent = sequence
      // 실패하면 펼친 공고만 따로 받는다
      const request = getBoards().catch((error: unknown) => {
        console.error(error)
        return []
      })
      bulk = request
      return async () => {
        const boards = await request
        if (bulk !== request) return
        bulk = null
        for (const board of boards) receive(board.posting.posting_id, board, sent)
        const { expandedId, boards: kept } = get()
        if (expandedId !== null && !kept[expandedId]) await loadExpanded()
      }
    },

    beginSave(postingId: string): Save {
      const { list } = requests
      // 로그아웃하면 saves가 새것으로 바뀐다
      const started = saves
      const state = started.get(postingId) ?? { count: 0, stale: false }
      started.set(postingId, state)
      state.count++
      lastSaved.set(postingId, ++sequence)

      return {
        apply(change) {
          if (started !== saves) return
          const board = get().boards[postingId]
          if (board) set(withBoard(postingId, change(board)))
          else state.stale = true
        },

        async end() {
          lastSaved.set(postingId, ++sequence)
          state.count--
          // 새로고침한 뒤에 받은 보드에는 이 저장이 빠졌을 수 있다
          if (list !== requests.list) state.stale = true
          if (started !== saves || state.count > 0 || !state.stale) return
          state.stale = false
          fetching.delete(postingId)
          if (get().expandedId === postingId) await loadExpanded()
          else set({ boards: without(get().boards, postingId) })
        },
      }
    },
  }
}

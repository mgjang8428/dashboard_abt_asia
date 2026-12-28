import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../api/apiError.ts'
import {
  getSyncLogs,
  getSyncRuns,
  getSyncStatus,
  resetEmployeeSync,
  startEmployeeSync,
  type SyncLog,
  type SyncLogLevel,
  type SyncResetResult,
  type SyncRun,
  type SyncStatus,
} from '../../model/admin/syncApi.ts'

type LoadState = 'loading' | 'error' | 'ready'

export interface SyncState {
  statusState: LoadState
  status: SyncStatus | null
  runsState: LoadState
  runs: SyncRun[]
  running: boolean
  /** 방금 끝난 실행. 없으면 null. */
  finishedRun: SyncRun | null
  /** 실행 요청이 실패한 이유. */
  startError: string | null
  resetting: boolean
  /** 방금 끝난 초기화가 지운 수. 없으면 null. */
  resetResult: SyncResetResult | null
  /** 초기화 요청이 실패한 이유. */
  resetError: string | null
  /** 로그를 보는 실행의 번호. 고르지 않았으면 null. */
  selectedRunId: number | null
  logsState: LoadState
  logs: SyncLog[]
  /** 고른 레벨. null이면 전체. */
  level: SyncLogLevel | null
  /** 현황과 실행 기록을 따로 불러온다. */
  load: () => Promise<void>
  /** 화면을 열 때 부른다. 동기화나 초기화 중이 아니면 이전 결과와 에러를 비우고 불러온다. */
  open: () => Promise<void>
  loadStatus: () => Promise<void>
  loadRuns: () => Promise<void>
  /** 동기화를 실행한다. 성공하든 실패하든 현황과 실행 기록을 다시 불러온다. 초기화 중에는 실행하지 않는다. */
  start: () => Promise<void>
  /** 초기화한다. 성공하든 실패하든 현황을 다시 불러온다. 동기화 중에는 실행하지 않는다. */
  reset: () => Promise<void>
  selectRun: (runId: number) => Promise<void>
  selectLevel: (level: SyncLogLevel | null) => void
}

export function createSyncStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let statusRequest = 0
  let runsRequest = 0
  let logsRequest = 0
  // 로그를 받을 때의 실행 결과. 달라지면 로그를 다시 받는다
  let logsResult: SyncRun['result'] | undefined

  return createStore<SyncState>()((set, get) => ({
    statusState: 'loading',
    status: null,
    runsState: 'loading',
    runs: [],
    running: false,
    finishedRun: null,
    startError: null,
    resetting: false,
    resetResult: null,
    resetError: null,
    selectedRunId: null,
    logsState: 'loading',
    logs: [],
    level: null,

    async load() {
      await Promise.all([get().loadStatus(), get().loadRuns()])
    },

    async open() {
      const { running, resetting } = get()
      if (!running && !resetting) set({ finishedRun: null, startError: null, resetResult: null, resetError: null })
      await get().load()
    },

    async loadStatus() {
      const request = ++statusRequest
      set({ statusState: 'loading', status: null })
      try {
        const status = await getSyncStatus()
        if (request !== statusRequest) return
        set({ statusState: 'ready', status })
      } catch (error) {
        if (request !== statusRequest) return
        console.error(error)
        set({ statusState: 'error' })
      }
    },

    async loadRuns() {
      const request = ++runsRequest
      set({ runsState: 'loading' })
      try {
        const runs = await getSyncRuns()
        if (request !== runsRequest) return
        set({ runsState: 'ready', runs })
        const { selectedRunId } = get()
        const selected = runs.find(({ run_id }) => run_id === selectedRunId)
        if (selected && selected.result !== logsResult) await get().selectRun(selected.run_id)
      } catch (error) {
        if (request !== runsRequest) return
        console.error(error)
        set({ runsState: 'error', runs: [] })
      }
    },

    async start() {
      if (get().running || get().resetting) return
      set({ running: true, finishedRun: null, startError: null, resetResult: null, resetError: null })
      try {
        set({ finishedRun: await startEmployeeSync() })
      } catch (error) {
        console.error(error)
        // 응답을 받지 못했으면 서버에서는 실행됐을 수 있다
        // 500 이상은 반영이 끝난 뒤의 실패일 수 있어 서버의 안내 대신 확인을 요청한다
        set({
          startError:
            error instanceof ApiError && error.status < 500
              ? error.message
              : '동기화 결과를 받지 못했습니다. 실행 기록을 확인해 주세요',
        })
      }
      set({ running: false })
      await get().load()
    },

    async reset() {
      if (get().running || get().resetting) return
      set({ resetting: true, finishedRun: null, startError: null, resetResult: null, resetError: null })
      try {
        set({ resetResult: await resetEmployeeSync() })
      } catch (error) {
        console.error(error)
        // 500 이상이거나 응답을 받지 못했으면 지우는 도중에 실패했을 수 있다
        set({
          resetError:
            error instanceof ApiError && error.status < 500
              ? error.message
              : '일부만 지워졌을 수 있습니다. 다시 초기화해 주세요',
        })
      }
      set({ resetting: false })
      await get().loadStatus()
    },

    async selectRun(runId) {
      const request = ++logsRequest
      logsResult = get().runs.find((run) => run.run_id === runId)?.result
      set({ selectedRunId: runId, logsState: 'loading', logs: [] })
      try {
        const logs = await getSyncLogs(runId)
        if (request !== logsRequest) return
        set({ logsState: 'ready', logs })
      } catch (error) {
        if (request !== logsRequest) return
        console.error(error)
        set({ logsState: 'error' })
      }
    },

    selectLevel(level) {
      set({ level })
    },
  }))
}

/** 동기화나 초기화 중에 다른 메뉴에 다녀와도 다시 실행할 수 없도록 화면 밖에 하나만 둔다. */
export const syncStore = createSyncStore()

import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../api/apiError.ts'
import { deleteAllLogs, deleteLogs, getLogDates, getLogs, type LogLevel, type LogPage } from '../../model/admin/logApi.ts'
import { appendPage, pickDate } from '../../model/admin/logList.ts'

type LoadState = 'loading' | 'error' | 'ready'

export interface LogViewState {
  dates: string[]
  datesState: LoadState
  /** 고른 날짜. 로그가 있는 날짜가 없으면 null. */
  date: string | null
  /** 고른 레벨. null이면 전체. */
  level: LogLevel | null
  logsState: LoadState
  page: LogPage | null
  /** 고른 날짜의 레벨별 건수. 레벨을 바꿔 다시 불러오는 동안에도 남긴다. */
  counts: LogPage['counts'] | null
  loadingMore: boolean
  moreError: string | null
  /** 진행 중인 삭제. 'date'는 날짜 하나, 'all'은 전체. 없으면 null. */
  deleting: 'date' | 'all' | null
  deleteError: string | null
  /** 날짜 목록과 고른 날짜의 로그를 불러온다. 새로고침에도 쓴다. */
  load: () => Promise<void>
  /** 고른 날짜의 로그를 처음부터 불러온다. */
  loadLogs: () => Promise<void>
  loadMore: () => Promise<void>
  selectDate: (date: string) => Promise<void>
  selectLevel: (level: LogLevel | null) => Promise<void>
  remove: (date: string) => Promise<void>
  removeAll: () => Promise<void>
}

function reason(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

/** 시스템 로그 화면의 상태와 동작. 화면마다 하나씩 만든다. */
export function createLogViewStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let datesRequest = 0
  let logsRequest = 0

  const store = createStore<LogViewState>()((set, get) => ({
    dates: [],
    datesState: 'loading',
    date: null,
    level: null,
    logsState: 'loading',
    page: null,
    counts: null,
    loadingMore: false,
    moreError: null,
    deleting: null,
    deleteError: null,

    async load() {
      const request = ++datesRequest
      logsRequest++
      set({ datesState: 'loading', logsState: 'loading', page: null, loadingMore: false, moreError: null, deleteError: null })
      try {
        const dates = await getLogDates()
        if (request !== datesRequest) return
        const date = pickDate(dates, get().date)
        set({ dates, datesState: 'ready', date, counts: date === get().date ? get().counts : null })
      } catch (error) {
        if (request !== datesRequest) return
        console.error(error)
        set({ datesState: 'error' })
        return
      }
      await get().loadLogs()
    },

    async loadLogs() {
      const { date, level } = get()
      const request = ++logsRequest
      set({ logsState: 'loading', page: null, loadingMore: false, moreError: null })
      if (date === null) return
      try {
        const page = await getLogs({ date, level, before: null })
        if (request !== logsRequest) return
        set({ logsState: 'ready', page, counts: page.counts })
      } catch (error) {
        if (request !== logsRequest) return
        console.error(error)
        set({ logsState: 'error' })
      }
    },

    async loadMore() {
      const { date, level, page, loadingMore } = get()
      if (date === null || page === null || page.next_before === null || loadingMore) return
      const request = logsRequest
      set({ loadingMore: true, moreError: null })
      try {
        const next = await getLogs({ date, level, before: page.next_before })
        if (request !== logsRequest) return
        set({ loadingMore: false, page: appendPage(page, next), counts: next.counts })
      } catch (error) {
        if (request !== logsRequest) return
        console.error(error)
        set({ loadingMore: false, moreError: reason(error, '잠시 후 다시 시도해 주세요') })
      }
    },

    async selectDate(date) {
      if (date === get().date) return
      set({ date, counts: null, deleteError: null })
      await get().loadLogs()
    },

    async selectLevel(level) {
      if (level === get().level) return
      set({ level, deleteError: null })
      await get().loadLogs()
    },

    async remove(date) {
      await runDelete('date', `${date} 로그`, () => deleteLogs(date))
    },

    async removeAll() {
      await runDelete('all', '전체 로그', deleteAllLogs)
    },
  }))

  /** 삭제를 한 번에 하나만 보낸다. 성공하면 다시 불러오고, 실패하면 보던 화면을 둔다. */
  async function runDelete(kind: 'date' | 'all', target: string, request: () => Promise<void>) {
    if (store.getState().deleting) return
    store.setState({ deleting: kind, deleteError: null })
    try {
      await request()
    } catch (error) {
      console.error(error)
      store.setState({ deleting: null, deleteError: `${target}: ${reason(error, '삭제하지 못했습니다. 다시 시도해 주세요')}` })
      return
    }
    // 고른 날짜를 비워 가장 최근 날짜를 연다
    store.setState({ deleting: null, date: null, counts: null })
    await store.getState().load()
  }

  return store
}

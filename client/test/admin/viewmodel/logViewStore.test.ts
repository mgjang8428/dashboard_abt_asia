import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAllLogs, deleteLogs, getLogDates, getLogs, type LogPage } from '../../../src/admin/model/logApi.ts'
import { createLogViewStore } from '../../../src/admin/viewmodel/logViewStore.ts'
import { ApiError } from '../../../src/api/apiError.ts'

vi.mock('../../../src/admin/model/logApi.ts')

const page = (message: string, next_before: number | null = null): LogPage => ({
  logs: [{ time: '10:00:00', level: 'INFO', api: 'GET /me', message }],
  counts: { DEBUG: 0, INFO: 1, WARN: 0, ERROR: 0 },
  next_before,
  has_unreadable: false,
})

/** 원하는 때에 응답하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

/** 처음 불러오기를 마친 화면. */
async function opened(first = page('첫 쪽', 3)) {
  vi.mocked(getLogs).mockResolvedValueOnce(first)
  const store = createLogViewStore()
  await store.getState().load()
  return store
}

const messages = (store: ReturnType<typeof createLogViewStore>) =>
  store.getState().page?.logs.map(({ message }) => message)

describe('logViewStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getLogDates).mockResolvedValue(['2026-12-24', '2026-12-23'])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('가장 최근 날짜를 먼저 연다', async () => {
    const store = await opened()

    expect(getLogs).toHaveBeenCalledWith({ date: '2026-12-24', level: null, before: null })
    expect(store.getState()).toMatchObject({ datesState: 'ready', logsState: 'ready', date: '2026-12-24' })
  })

  it('날짜가 없으면 로그를 부르지 않는다', async () => {
    vi.mocked(getLogDates).mockResolvedValue([])
    const store = createLogViewStore()
    await store.getState().load()

    expect(store.getState()).toMatchObject({ datesState: 'ready', date: null, counts: null })
    expect(getLogs).not.toHaveBeenCalled()
  })

  it('날짜 목록과 로그를 불러오지 못하면 실패로 두고, 다시 시도할 수 있다', async () => {
    vi.mocked(getLogDates).mockRejectedValueOnce(new Error('실패'))
    const store = createLogViewStore()
    await store.getState().load()
    expect(store.getState().datesState).toBe('error')

    vi.mocked(getLogs).mockRejectedValueOnce(new Error('실패')).mockResolvedValueOnce(page('다시'))
    await store.getState().load()
    expect(store.getState().logsState).toBe('error')

    await store.getState().loadLogs()
    expect(messages(store)).toEqual(['다시'])
  })

  it.each([
    ['날짜', (store: ReturnType<typeof createLogViewStore>) => store.getState().selectDate('2026-12-23')],
    ['레벨', (store: ReturnType<typeof createLogViewStore>) => store.getState().selectLevel('ERROR')],
  ])('%s를 바꾼 뒤 늦게 온 이전 응답은 버린다', async (_name, change) => {
    const store = await opened()
    const slow = deferred<LogPage>()
    vi.mocked(getLogs).mockReturnValueOnce(slow.promise).mockResolvedValueOnce(page('지금'))

    const first = store.getState().loadLogs()
    await change(store)
    slow.resolve(page('이전'))
    await first

    expect(messages(store)).toEqual(['지금'])
  })

  it('더 보기는 next_before를 보내 뒤에 붙인다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValueOnce(page('둘째 쪽'))

    await store.getState().loadMore()

    expect(getLogs).toHaveBeenLastCalledWith({ date: '2026-12-24', level: null, before: 3 })
    expect(messages(store)).toEqual(['첫 쪽', '둘째 쪽'])
    expect(store.getState().page?.next_before).toBeNull()
  })

  it('더 보기를 두 번 눌러도 한 번만 부른다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValueOnce(page('둘째 쪽'))

    await Promise.all([store.getState().loadMore(), store.getState().loadMore()])

    expect(getLogs).toHaveBeenCalledTimes(2)
    expect(messages(store)).toEqual(['첫 쪽', '둘째 쪽'])
  })

  it('더 보기 중에 레벨을 바꾸면 늦게 온 로그를 붙이지 않는다', async () => {
    const store = await opened()
    const slow = deferred<LogPage>()
    vi.mocked(getLogs).mockReturnValueOnce(slow.promise).mockResolvedValueOnce(page('경고', 2))

    const more = store.getState().loadMore()
    await store.getState().selectLevel('WARN')
    slow.resolve(page('이전 둘째 쪽'))
    await more

    expect(messages(store)).toEqual(['경고'])
    expect(store.getState().loadingMore).toBe(false)
  })

  it('더 보기가 실패하면 보이는 로그는 두고 이유를 알리며, 다시 부를 수 있다', async () => {
    const store = await opened()
    vi.mocked(getLogs)
      .mockRejectedValueOnce(new ApiError(500, 'CODE', '서버 오류'))
      .mockResolvedValueOnce(page('둘째 쪽'))

    await store.getState().loadMore()
    expect(messages(store)).toEqual(['첫 쪽'])
    expect(store.getState().moreError).toBe('서버 오류')

    await store.getState().loadMore()
    expect(messages(store)).toEqual(['첫 쪽', '둘째 쪽'])
    expect(store.getState().moreError).toBeNull()
  })

  it('새로고침은 고른 날짜와 레벨을 유지한다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValue(page('a'))
    await store.getState().selectDate('2026-12-23')
    await store.getState().selectLevel('INFO')

    await store.getState().load()

    expect(getLogs).toHaveBeenLastCalledWith({ date: '2026-12-23', level: 'INFO', before: null })
  })

  it('새로고침했을 때 고른 날짜가 사라졌으면 가장 최근 날짜를 연다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValue(page('a'))
    await store.getState().selectDate('2026-12-23')
    vi.mocked(getLogDates).mockResolvedValue(['2026-12-24'])

    await store.getState().load()

    expect(store.getState().date).toBe('2026-12-24')
  })

  it('지우는 동안에는 다시 지우지 않고, 성공하면 날짜 목록을 다시 불러와 가장 최근 날짜를 연다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValue(page('a'))
    await store.getState().selectDate('2026-12-23')
    const slow = deferred<void>()
    vi.mocked(deleteLogs).mockReturnValueOnce(slow.promise)

    const removing = store.getState().remove('2026-12-23')
    await store.getState().remove('2026-12-23')
    expect(store.getState().deleting).toBe('date')
    slow.resolve()
    await removing

    expect(deleteLogs).toHaveBeenCalledTimes(1)
    expect(getLogDates).toHaveBeenCalledTimes(2)
    expect(store.getState()).toMatchObject({ deleting: null, date: '2026-12-24' })
    expect(getLogs).toHaveBeenLastCalledWith({ date: '2026-12-24', level: null, before: null })
  })

  it('삭제에 실패하면 목록은 그대로 두고 이유를 알린다', async () => {
    const store = await opened()
    vi.mocked(deleteLogs).mockRejectedValueOnce(new ApiError(400, 'CODE', '지울 수 없습니다'))

    await store.getState().remove('2026-12-24')

    expect(getLogDates).toHaveBeenCalledTimes(1)
    expect(messages(store)).toEqual(['첫 쪽'])
    expect(store.getState()).toMatchObject({ deleting: null, deleteError: '2026-12-24 로그: 지울 수 없습니다' })
  })

  it('전체 삭제는 다른 삭제와 겹쳐 보내지 않고, 성공하면 가장 최근 날짜를 연다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValue(page('a'))
    await store.getState().selectDate('2026-12-23')
    const slow = deferred<void>()
    vi.mocked(deleteAllLogs).mockReturnValueOnce(slow.promise)
    vi.mocked(getLogDates).mockResolvedValue(['2026-12-24'])

    const removing = store.getState().removeAll()
    await store.getState().removeAll()
    await store.getState().remove('2026-12-23')
    expect(store.getState().deleting).toBe('all')
    slow.resolve()
    await removing

    expect(deleteAllLogs).toHaveBeenCalledTimes(1)
    expect(deleteLogs).not.toHaveBeenCalled()
    expect(getLogDates).toHaveBeenCalledTimes(2)
    expect(store.getState()).toMatchObject({ deleting: null, dates: ['2026-12-24'], date: '2026-12-24' })
    expect(getLogs).toHaveBeenLastCalledWith({ date: '2026-12-24', level: null, before: null })
  })

  it('날짜를 지우는 동안에는 전체 삭제를 보내지 않는다', async () => {
    const store = await opened()
    vi.mocked(getLogs).mockResolvedValue(page('a'))
    const slow = deferred<void>()
    vi.mocked(deleteLogs).mockReturnValueOnce(slow.promise)

    const removing = store.getState().remove('2026-12-24')
    await store.getState().removeAll()
    slow.resolve()
    await removing

    expect(deleteAllLogs).not.toHaveBeenCalled()
  })

  it('전체 삭제에 실패하면 보던 목록은 그대로 두고 이유를 알린다', async () => {
    const store = await opened()
    vi.mocked(deleteAllLogs).mockRejectedValueOnce(new ApiError(500, 'CODE', '서버 오류'))

    await store.getState().removeAll()

    expect(getLogDates).toHaveBeenCalledTimes(1)
    expect(messages(store)).toEqual(['첫 쪽'])
    expect(store.getState()).toMatchObject({
      deleting: null,
      dates: ['2026-12-24', '2026-12-23'],
      date: '2026-12-24',
      deleteError: '전체 로그: 서버 오류',
    })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getSyncLogs,
  getSyncRuns,
  getSyncStatus,
  resetEmployeeSync,
  startEmployeeSync,
  type SyncRun,
} from '../../../src/model/admin/syncApi.ts'
import { createSyncStore } from '../../../src/store/admin/syncStore.ts'
import { ApiError } from '../../../src/api/apiError.ts'
import { syncRun, syncStatus } from '../../model/admin/syncFixtures.ts'

vi.mock('../../../src/model/admin/syncApi.ts')

/** 원하는 때에 응답하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve
  })
  return { promise, resolve }
}

describe('syncStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getSyncStatus).mockResolvedValue(syncStatus())
    vi.mocked(getSyncRuns).mockResolvedValue([syncRun()])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('현황과 실행 기록은 따로 불러와, 하나가 실패해도 다른 하나는 남고 다시 시도할 수 있다', async () => {
    vi.mocked(getSyncStatus).mockRejectedValueOnce(new Error('실패'))
    const store = createSyncStore()
    await store.getState().load()
    expect(store.getState()).toMatchObject({ statusState: 'error', runsState: 'ready', runs: [syncRun()] })

    await store.getState().loadStatus()
    expect(store.getState()).toMatchObject({ statusState: 'ready', status: syncStatus() })

    vi.mocked(getSyncRuns).mockRejectedValueOnce(new Error('실패'))
    await store.getState().load()
    expect(store.getState()).toMatchObject({ statusState: 'ready', runsState: 'error' })
  })

  it('실행 중에는 다시 실행하지 않고, 끝나면 결과를 두고 현황과 기록을 다시 불러온다', async () => {
    const slow = deferred<SyncRun>()
    vi.mocked(startEmployeeSync).mockReturnValue(slow.promise)
    const store = createSyncStore()

    const first = store.getState().start()
    await store.getState().start()
    expect(startEmployeeSync).toHaveBeenCalledTimes(1)
    expect(store.getState().running).toBe(true)
    expect(getSyncStatus).not.toHaveBeenCalled()

    slow.resolve(syncRun())
    await first
    expect(store.getState()).toMatchObject({ running: false, finishedRun: syncRun(), startError: null })
    expect(getSyncStatus).toHaveBeenCalledTimes(1)
    expect(getSyncRuns).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['서버의 안내', new ApiError(400, 'CODE', '다른 작업이 진행 중입니다'), '다른 작업이 진행 중입니다'],
    ['통신 실패', new Error('timeout'), '동기화 결과를 받지 못했습니다. 실행 기록을 확인해 주세요'],
  ])('실행이 실패하면(%s) 이유를 두고 현황과 기록을 다시 불러온다', async (_name, error, message) => {
    vi.mocked(startEmployeeSync).mockRejectedValue(error)
    const store = createSyncStore()

    await store.getState().start()

    expect(store.getState()).toMatchObject({ running: false, finishedRun: null, startError: message })
    expect(getSyncStatus).toHaveBeenCalledTimes(1)
    expect(getSyncRuns).toHaveBeenCalledTimes(1)
  })

  it('고른 실행의 로그를 불러오고, 늦게 온 이전 응답은 버린다', async () => {
    const slow = deferred<Awaited<ReturnType<typeof getSyncLogs>>>()
    const log = { level: 'INFO' as const, key: '001', message: '추가', created_at: '' }
    vi.mocked(getSyncLogs).mockReturnValueOnce(slow.promise).mockResolvedValueOnce([log])
    const store = createSyncStore()

    const first = store.getState().selectRun(1)
    await store.getState().selectRun(2)
    slow.resolve([])
    await first

    expect(store.getState()).toMatchObject({ selectedRunId: 2, logsState: 'ready', logs: [log] })
  })

  it('로그를 불러오지 못하면 실패로 둔다', async () => {
    vi.mocked(getSyncLogs).mockRejectedValue(new Error('실패'))
    const store = createSyncStore()

    await store.getState().selectRun(1)

    expect(store.getState().logsState).toBe('error')
  })

  it('기록을 다시 받았을 때 고른 실행의 결과가 달라졌으면 로그도 다시 불러온다', async () => {
    const log = { level: 'INFO' as const, key: '001', message: '추가', created_at: '' }
    vi.mocked(getSyncRuns).mockResolvedValue([syncRun({ result: 'RUNNING', finished_at: '' })])
    vi.mocked(getSyncLogs).mockResolvedValueOnce([]).mockResolvedValue([log])
    const store = createSyncStore()
    await store.getState().load()
    await store.getState().selectRun(1)

    await store.getState().loadRuns()
    expect(getSyncLogs).toHaveBeenCalledTimes(1)

    // 불러오기에 한 번 실패한 뒤에도 알아챈다
    vi.mocked(getSyncRuns).mockRejectedValueOnce(new Error('실패')).mockResolvedValue([syncRun()])
    await store.getState().loadRuns()
    await store.getState().loadRuns()

    expect(getSyncLogs).toHaveBeenCalledTimes(2)
    expect(store.getState()).toMatchObject({ logsState: 'ready', logs: [log] })
  })

  it.each([500, 503])('서버 오류(%i)는 반영이 끝났을 수 있으므로 실행 기록을 확인하라고 안내한다', async (status) => {
    vi.mocked(startEmployeeSync).mockRejectedValue(new ApiError(status, 'CODE', '서버 오류가 발생했습니다'))
    const store = createSyncStore()

    await store.getState().start()

    expect(store.getState().startError).toBe('동기화 결과를 받지 못했습니다. 실행 기록을 확인해 주세요')
  })

  it('화면을 다시 열면 이전 결과와 에러를 비운다', async () => {
    vi.mocked(startEmployeeSync).mockResolvedValueOnce(syncRun()).mockRejectedValueOnce(new Error('실패'))
    const store = createSyncStore()

    await store.getState().start()
    await store.getState().open()
    expect(store.getState()).toMatchObject({ finishedRun: null, startError: null, statusState: 'ready' })

    await store.getState().start()
    await store.getState().open()
    expect(store.getState().startError).toBeNull()
  })

  it('실행 중에 화면을 다시 열면 실행 중인 상태를 그대로 둔다', async () => {
    const slow = deferred<SyncRun>()
    vi.mocked(startEmployeeSync).mockReturnValue(slow.promise)
    const store = createSyncStore()

    const running = store.getState().start()
    await store.getState().open()
    expect(store.getState().running).toBe(true)

    slow.resolve(syncRun())
    await running
    expect(store.getState().finishedRun).toEqual(syncRun())
  })

  it('현황과 실행 기록의 늦게 온 이전 응답은 버린다', async () => {
    const status = deferred<ReturnType<typeof syncStatus>>()
    const runs = deferred<SyncRun[]>()
    vi.mocked(getSyncStatus).mockReturnValueOnce(status.promise)
    vi.mocked(getSyncRuns).mockReturnValueOnce(runs.promise)
    const store = createSyncStore()

    const first = store.getState().load()
    await store.getState().load()
    status.resolve(syncStatus({ cleaned: { count: 1 } }))
    runs.resolve([])
    await first

    expect(store.getState()).toMatchObject({ status: syncStatus(), runs: [syncRun()] })
  })

  it('초기화 중에는 다시 초기화하거나 동기화하지 않고, 화면을 다시 열어도 유지한다', async () => {
    const slow = deferred<Awaited<ReturnType<typeof resetEmployeeSync>>>()
    vi.mocked(resetEmployeeSync).mockReturnValue(slow.promise)
    const store = createSyncStore()

    const first = store.getState().reset()
    await store.getState().reset()
    await store.getState().start()
    await store.getState().open()
    expect(resetEmployeeSync).toHaveBeenCalledTimes(1)
    expect(startEmployeeSync).not.toHaveBeenCalled()
    expect(store.getState().resetting).toBe(true)
    vi.mocked(getSyncStatus).mockClear()

    slow.resolve({ employees: 2, accounts: 2, invitations: 1 })
    await first
    expect(store.getState()).toMatchObject({ resetting: false, resetResult: { employees: 2, accounts: 2, invitations: 1 }, resetError: null })
    expect(getSyncStatus).toHaveBeenCalledTimes(1)

    await store.getState().open()
    expect(store.getState().resetResult).toBeNull()
  })

  it('동기화 중에는 초기화하지 않는다', async () => {
    const slow = deferred<SyncRun>()
    vi.mocked(startEmployeeSync).mockReturnValue(slow.promise)
    const store = createSyncStore()

    const running = store.getState().start()
    await store.getState().reset()
    expect(resetEmployeeSync).not.toHaveBeenCalled()

    slow.resolve(syncRun())
    await running
  })

  const partial = '일부만 지워졌을 수 있습니다. 다시 초기화해 주세요'
  it.each([
    [new ApiError(400, 'CODE', '다른 작업이 진행 중입니다'), '다른 작업이 진행 중입니다'],
    [new ApiError(403, 'CODE', '권한이 없습니다'), '권한이 없습니다'],
    [new ApiError(500, 'CODE', '서버 오류가 발생했습니다'), partial],
    [new Error('timeout'), partial],
  ])('초기화가 실패하면(%s) 이유를 두고 현황을 다시 불러온다', async (error, message) => {
    vi.mocked(resetEmployeeSync).mockRejectedValue(error)
    const store = createSyncStore()

    await store.getState().reset()

    expect(store.getState()).toMatchObject({ resetting: false, resetResult: null, resetError: message })
    expect(getSyncStatus).toHaveBeenCalledTimes(1)
  })
})

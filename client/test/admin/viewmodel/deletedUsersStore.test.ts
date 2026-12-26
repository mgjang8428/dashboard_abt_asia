import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDeletedUsers, type DeletedUser } from '../../../src/admin/model/userApi.ts'
import { createDeletedUsersStore } from '../../../src/admin/viewmodel/deletedUsersStore.ts'

vi.mock('../../../src/admin/model/userApi.ts')

const deleted = (employee_id: number): DeletedUser => ({
  employee_id,
  employee_no: `00${employee_id}`,
  name: '박영희',
  corporation: '',
  team: '',
  deleted_at: '2026-12-25T10:00:00+09:00',
})

/** 원하는 때에 응답하거나 실패하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

describe('deletedUsersStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('부를 때마다 새로 불러오고, 서버가 준 순서를 그대로 둔다', async () => {
    vi.mocked(getDeletedUsers).mockResolvedValue([deleted(2), deleted(1)])
    const store = createDeletedUsersStore()

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', users: [deleted(2), deleted(1)] })

    const reload = store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'loading', users: [] })
    await reload
    expect(getDeletedUsers).toHaveBeenCalledTimes(2)
  })

  it('실패하면 에러 상태가 되고 다시 시도할 수 있다', async () => {
    vi.mocked(getDeletedUsers).mockRejectedValueOnce(new Error('실패')).mockResolvedValue([deleted(1)])
    const store = createDeletedUsersStore()

    await store.getState().load()
    expect(store.getState().loadState).toBe('error')

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', users: [deleted(1)] })
  })

  it('늦게 온 이전 응답과 실패는 새 결과를 덮지 않는다', async () => {
    const oldSuccess = deferred<DeletedUser[]>()
    const oldFailure = deferred<DeletedUser[]>()
    vi.mocked(getDeletedUsers)
      .mockReturnValueOnce(oldSuccess.promise)
      .mockReturnValueOnce(oldFailure.promise)
      .mockResolvedValue([deleted(2)])
    const store = createDeletedUsersStore()

    const first = store.getState().load()
    const second = store.getState().load()
    await store.getState().load()
    oldSuccess.resolve([deleted(1)])
    oldFailure.reject(new Error('실패'))
    await Promise.all([first, second])

    expect(store.getState()).toMatchObject({ loadState: 'ready', users: [deleted(2)] })
  })
})

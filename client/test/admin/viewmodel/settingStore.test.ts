import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSetting, updateSetting, type Setting } from '../../../src/admin/model/settingApi.ts'
import { createSettingStore } from '../../../src/admin/viewmodel/settingStore.ts'
import { ApiError } from '../../../src/api/apiError.ts'

vi.mock('../../../src/admin/model/settingApi.ts')

const initial: Setting = { log_debug: false, log_info: true }

/** 원하는 때에 응답하는 요청. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve
  })
  return { promise, resolve }
}

/** 처음 불러오기를 마친 화면. */
async function opened() {
  const store = createSettingStore()
  await store.getState().load()
  return store
}

describe('settingStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getSetting).mockResolvedValue(initial)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('불러오기 전에는 값이 없고, 누를 수도 없다', async () => {
    const store = createSettingStore()
    await store.getState().toggle('log_debug')

    expect(store.getState()).toMatchObject({ loadState: 'loading', setting: null })
    expect(updateSetting).not.toHaveBeenCalled()
  })

  it('불러오지 못하면 값 없이 실패로 두고, 다시 시도할 수 있다', async () => {
    vi.mocked(getSetting).mockRejectedValueOnce(new Error('실패'))
    const store = await opened()
    expect(store.getState()).toMatchObject({ loadState: 'error', setting: null })

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', setting: initial })
  })

  it('늦게 온 이전 불러오기 응답은 버린다', async () => {
    const slow = deferred<Setting>()
    vi.mocked(getSetting).mockReturnValueOnce(slow.promise)
    const store = createSettingStore()

    const first = store.getState().load()
    await store.getState().load()
    slow.resolve({ log_debug: true, log_info: false })
    await first

    expect(store.getState().setting).toEqual(initial)
  })

  it.each([
    ['log_debug' as const, { log_debug: true, log_info: true }],
    ['log_info' as const, { log_debug: false, log_info: false }],
  ])('%s를 누르면 두 값을 모두 보낸다', async (key, next) => {
    vi.mocked(updateSetting).mockResolvedValue(next)
    const store = await opened()

    await store.getState().toggle(key)

    expect(updateSetting).toHaveBeenCalledWith(next)
    expect(store.getState()).toMatchObject({ setting: next, saving: false, saveError: null })
  })

  it('저장에 성공하면 서버가 돌려준 값을 쓴다', async () => {
    const saved = { log_debug: true, log_info: false }
    vi.mocked(updateSetting).mockResolvedValue(saved)
    const store = await opened()

    await store.getState().toggle('log_debug')

    expect(store.getState().setting).toEqual(saved)
  })

  it('저장하는 동안에는 어느 스위치를 눌러도 다시 보내지 않는다', async () => {
    const slow = deferred<Setting>()
    vi.mocked(updateSetting).mockReturnValueOnce(slow.promise)
    const store = await opened()

    const saving = store.getState().toggle('log_debug')
    await store.getState().toggle('log_debug')
    await store.getState().toggle('log_info')
    expect(store.getState()).toMatchObject({ saving: true, setting: { log_debug: true, log_info: true } })
    slow.resolve({ log_debug: true, log_info: true })
    await saving

    expect(updateSetting).toHaveBeenCalledTimes(1)
    expect(store.getState().saving).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', '올바르지 않습니다'), '올바르지 않습니다'],
    ['기본 안내', new Error('실패'), '저장하지 못했습니다. 다시 시도해 주세요'],
  ])('저장에 실패하면 원래 값으로 되돌리고 %s를 보여준다', async (_name, error, message) => {
    vi.mocked(updateSetting).mockRejectedValueOnce(error)
    const store = await opened()

    await store.getState().toggle('log_debug')

    expect(store.getState()).toMatchObject({ setting: initial, saving: false, saveError: message })
  })

  it('다시 누르면 이전 에러를 지운다', async () => {
    vi.mocked(updateSetting).mockRejectedValueOnce(new Error('실패'))
    const store = await opened()
    await store.getState().toggle('log_debug')
    const slow = deferred<Setting>()
    vi.mocked(updateSetting).mockReturnValueOnce(slow.promise)

    const saving = store.getState().toggle('log_debug')
    expect(store.getState().saveError).toBeNull()
    slow.resolve({ log_debug: true, log_info: true })
    await saving

    expect(store.getState().setting).toEqual({ log_debug: true, log_info: true })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAiSetting, updateAiSetting, type AiSetting } from '../../../src/model/aiProvider.ts'
import { createAiProviderStore } from '../../../src/store/admin/aiProviderStore.ts'
import { ApiError } from '../../../src/api/apiError.ts'

vi.mock('../../../src/model/aiProvider.ts')

const initial: AiSetting = { enabled: true, provider: 'gemini', available: ['gemini', 'claude'] }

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
  const store = createAiProviderStore()
  await store.getState().load()
  return store
}

describe('aiProviderStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getAiSetting).mockResolvedValue(initial)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('불러오기 전에는 값이 없고, 누를 수도 없다', async () => {
    const store = createAiProviderStore()
    await store.getState().toggle()
    await store.getState().select('claude')

    expect(store.getState()).toMatchObject({ loadState: 'loading', setting: null })
    expect(updateAiSetting).not.toHaveBeenCalled()
  })

  it('불러오지 못하면 실패로 두고, 다시 시도할 수 있다', async () => {
    vi.mocked(getAiSetting).mockRejectedValueOnce(new Error('실패'))
    const store = await opened()
    expect(store.getState()).toMatchObject({ loadState: 'error', setting: null })

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', setting: initial })
  })

  it('늦게 온 이전 불러오기 응답은 버린다', async () => {
    const slow = deferred<AiSetting>()
    vi.mocked(getAiSetting).mockReturnValueOnce(slow.promise)
    const store = createAiProviderStore()

    const first = store.getState().load()
    await store.getState().load()
    slow.resolve({ ...initial, enabled: false })
    await first

    expect(store.getState().setting).toEqual(initial)
  })

  it('AI를 고르면 그 값만 보내고, 서버가 돌려준 설정을 쓴다', async () => {
    const saved: AiSetting = { enabled: false, provider: 'claude', available: ['claude'] }
    vi.mocked(updateAiSetting).mockResolvedValue(saved)
    const store = await opened()

    await store.getState().select('claude')

    expect(vi.mocked(updateAiSetting).mock.calls).toStrictEqual([[{ provider: 'claude' }]])
    expect(store.getState()).toMatchObject({ setting: saved, saving: false, saveError: null })
  })

  it('스위치를 누르면 켜짐 값만 보낸다', async () => {
    vi.mocked(updateAiSetting).mockResolvedValue({ ...initial, enabled: false })
    const store = await opened()

    await store.getState().toggle()

    expect(vi.mocked(updateAiSetting).mock.calls).toStrictEqual([[{ enabled: false }]])
    expect(store.getState().setting?.enabled).toBe(false)
  })

  it('지금 고른 AI나 키가 없는 AI는 보내지 않는다', async () => {
    vi.mocked(getAiSetting).mockResolvedValue({ ...initial, available: ['gemini'] })
    const store = await opened()

    await store.getState().select('gemini')
    await store.getState().select('claude')

    expect(updateAiSetting).not.toHaveBeenCalled()
  })

  it('저장하는 동안에는 스위치도 AI도 다시 보내지 않는다', async () => {
    const slow = deferred<AiSetting>()
    vi.mocked(updateAiSetting).mockReturnValueOnce(slow.promise)
    const store = await opened()

    const saving = store.getState().select('claude')
    await store.getState().select('gemini')
    await store.getState().toggle()
    expect(store.getState()).toMatchObject({ saving: true, setting: { enabled: true, provider: 'claude' } })
    slow.resolve({ ...initial, provider: 'claude' })
    await saving

    expect(updateAiSetting).toHaveBeenCalledTimes(1)
    expect(store.getState().saving).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', 'Claude API 키가 없습니다'), 'Claude API 키가 없습니다'],
    ['기본 안내', new Error('실패'), '저장하지 못했습니다. 다시 시도해 주세요'],
  ])('저장에 실패하면 원래 값으로 되돌리고 %s를 보여준다', async (_name, error, message) => {
    vi.mocked(updateAiSetting).mockRejectedValue(error)
    const store = await opened()

    await store.getState().select('claude')
    expect(store.getState()).toMatchObject({ setting: initial, saving: false, saveError: message })

    await store.getState().toggle()
    expect(store.getState()).toMatchObject({ setting: initial, saving: false, saveError: message })
  })
})

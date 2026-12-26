import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMenuAccess, updateMenuAccess, type RoleMenuAccess } from '../../../src/admin/model/menuAccessApi.ts'
import { createMenuAccessStore } from '../../../src/admin/viewmodel/menuAccessStore.ts'
import { ApiError } from '../../../src/api/apiError.ts'

vi.mock('../../../src/admin/model/menuAccessApi.ts')

const initial: RoleMenuAccess[] = [
  { role_id: 2, name: 'C레벨', menus: { recruit: true, dashboard: false } },
  { role_id: 3, name: '일반', menus: { recruit: true, dashboard: false } },
]
const changed: RoleMenuAccess[] = [initial[0], { ...initial[1], menus: { recruit: true, dashboard: true } }]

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
  const store = createMenuAccessStore()
  await store.getState().load()
  return store
}

describe('menuAccessStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getMenuAccess).mockResolvedValue(initial)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('불러오기 전에는 값이 없고, 누를 수도 없다', async () => {
    const store = createMenuAccessStore()
    await store.getState().toggle(2, 'recruit')

    expect(store.getState()).toMatchObject({ loadState: 'loading', roles: [] })
    expect(updateMenuAccess).not.toHaveBeenCalled()
  })

  it('불러오지 못하면 실패로 두고, 다시 시도할 수 있다', async () => {
    vi.mocked(getMenuAccess).mockRejectedValueOnce(new Error('실패'))
    const store = await opened()
    expect(store.getState()).toMatchObject({ loadState: 'error', roles: [] })

    await store.getState().load()
    expect(store.getState()).toMatchObject({ loadState: 'ready', roles: initial })
  })

  it('늦게 온 이전 불러오기 응답은 버린다', async () => {
    const slow = deferred<RoleMenuAccess[]>()
    vi.mocked(getMenuAccess).mockReturnValueOnce(slow.promise)
    const store = createMenuAccessStore()

    const first = store.getState().load()
    await store.getState().load()
    slow.resolve(changed)
    await first

    expect(store.getState().roles).toEqual(initial)
  })

  it('스위치를 누르면 그 권한과 메뉴만 저장하고, 서버가 돌려준 값을 쓴다', async () => {
    vi.mocked(updateMenuAccess).mockResolvedValue(changed)
    const store = await opened()

    await store.getState().toggle(3, 'dashboard')

    expect(updateMenuAccess).toHaveBeenCalledExactlyOnceWith(3, 'dashboard', true)
    expect(store.getState()).toMatchObject({ roles: changed, saving: false, saveError: null })
  })

  it('저장하는 동안에는 어느 스위치를 눌러도 다시 보내지 않는다', async () => {
    const slow = deferred<RoleMenuAccess[]>()
    vi.mocked(updateMenuAccess).mockReturnValueOnce(slow.promise)
    const store = await opened()

    const saving = store.getState().toggle(3, 'dashboard')
    await store.getState().toggle(3, 'dashboard')
    await store.getState().toggle(2, 'recruit')
    expect(store.getState()).toMatchObject({ saving: true, roles: changed })
    slow.resolve(changed)
    await saving

    expect(updateMenuAccess).toHaveBeenCalledTimes(1)
    expect(store.getState().saving).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', '없는 메뉴입니다'), '없는 메뉴입니다'],
    ['기본 안내', new Error('실패'), '저장하지 못했습니다. 다시 시도해 주세요'],
  ])('저장에 실패하면 원래 값으로 되돌리고 %s를 보여준다', async (_name, error, message) => {
    vi.mocked(updateMenuAccess).mockRejectedValueOnce(error)
    const store = await opened()

    await store.getState().toggle(3, 'dashboard')

    expect(store.getState()).toMatchObject({ roles: initial, saving: false, saveError: message })
  })
})

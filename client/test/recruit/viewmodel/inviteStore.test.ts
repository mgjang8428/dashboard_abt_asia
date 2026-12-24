import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { getCandidates, type Candidates } from '../../../src/recruit/model/invitationApi.ts'
import { createInviteStore } from '../../../src/recruit/viewmodel/inviteStore.ts'

vi.mock('../../../src/recruit/model/invitationApi.ts')

const person = (employee_id: number, name: string) => ({ employee_id, name, team: '운영', part: '' })
const data: Candidates = { candidates: [person(1, '김가짜'), person(2, '김모의')], recent_ids: [2] }
const save = vi.fn<(employeeId: number) => Promise<boolean>>()
const failure = () => new ApiError(400, 'X', '초대할 수 없는 사람입니다')

async function opened() {
  const store = createInviteStore({ postingId: 'P-1', save })
  await store.getState().open()
  return store
}

describe('inviteStore', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getCandidates).mockReset().mockResolvedValue(data)
    save.mockReset().mockResolvedValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('열면 그 공고의 후보를 불러온다', async () => {
    const store = await opened()

    expect(getCandidates).toHaveBeenCalledExactlyOnceWith('P-1')
    expect(store.getState()).toMatchObject({ loadState: 'ready', data, query: '', highlight: null })
  })

  it('불러오지 못하면 이유를 남긴다', async () => {
    vi.mocked(getCandidates).mockRejectedValue(failure())
    const store = await opened()

    expect(store.getState()).toMatchObject({ loadState: 'error', error: '초대할 수 없는 사람입니다' })
  })

  it('통신 실패로 불러오지 못하면 저장이 아니라 불러오기 안내를 남긴다', async () => {
    vi.mocked(getCandidates).mockRejectedValue(new Error('network'))
    const store = await opened()

    expect(store.getState()).toMatchObject({
      loadState: 'error',
      error: '초대할 수 있는 사람을 불러오지 못했습니다. 창을 닫고 다시 열어 주세요',
    })
  })

  it('통신 실패로 초대하지 못하면 저장 실패 안내를 남긴다', async () => {
    save.mockRejectedValue(new Error('network'))
    const store = await opened()

    await store.getState().invite(1)

    expect(store.getState().error).toBe('저장하지 못했습니다. 다시 시도해 주세요')
  })

  it('방향키로 고르기 전의 Enter는 초대하지 않는다', async () => {
    const store = await opened()
    store.getState().search('김')

    await store.getState().pressKey('Enter', false)

    expect(save).not.toHaveBeenCalled()
  })

  it('한글을 조합하는 중의 Enter는 초대하지 않는다', async () => {
    const store = await opened()
    store.getState().search('김')
    await store.getState().pressKey('ArrowDown', false)

    await store.getState().pressKey('Enter', true)

    expect(save).not.toHaveBeenCalled()
  })

  it('방향키로 고르고 Enter를 누르면 초대하고, 칸을 비우고 목록에서 뺀다', async () => {
    const store = await opened()
    store.getState().search('김')
    await store.getState().pressKey('ArrowDown', false)
    await store.getState().pressKey('ArrowDown', false)
    await store.getState().pressKey('ArrowDown', false)
    expect(store.getState().highlight).toBe(1)

    await store.getState().pressKey('Enter', false)

    expect(save).toHaveBeenCalledExactlyOnceWith(2)
    expect(store.getState()).toMatchObject({ query: '', highlight: null })
    expect(store.getState().data.candidates).toEqual([person(1, '김가짜')])
  })

  it('위 방향키는 끝에서 시작하고, 검색어를 바꾸면 고른 것이 풀린다', async () => {
    const store = await opened()
    store.getState().search('김')

    await store.getState().pressKey('ArrowUp', false)
    expect(store.getState().highlight).toBe(1)

    store.getState().search('김가')
    expect(store.getState().highlight).toBeNull()
  })

  it('초대에 실패하면 검색어와 목록을 두고 이유를 남긴다', async () => {
    save.mockRejectedValue(failure())
    const store = await opened()
    store.getState().search('김')

    await store.getState().invite(1)

    expect(store.getState()).toMatchObject({ query: '김', data, error: '초대할 수 없는 사람입니다' })
  })

  it('저장 중이라 보내지 않았으면 목록에서 빼지 않는다', async () => {
    save.mockResolvedValue(false)
    const store = await opened()

    await store.getState().invite(1)

    expect(store.getState().data).toEqual(data)
  })

  it('창을 닫은 뒤에 온 후보는 버린다', async () => {
    const store = createInviteStore({ postingId: 'P-1', save })
    const loading = store.getState().open()
    store.getState().close()
    await loading

    expect(store.getState()).toMatchObject({ loadState: 'loading', data: { candidates: [] } })
  })

  it.each([true, false])('창을 닫은 뒤에 온 초대 결과는 창을 바꾸지 않는다 (성공: %s)', async (succeeds) => {
    const store = await opened()
    if (!succeeds) save.mockRejectedValue(failure())
    store.getState().search('김')
    const inviting = store.getState().invite(1)
    store.getState().close()
    await inviting

    expect(store.getState()).toMatchObject({ query: '김', data, error: null })
  })
})

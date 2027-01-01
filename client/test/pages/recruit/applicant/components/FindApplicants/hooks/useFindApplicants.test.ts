import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../../../src/api/apiError.ts'
import { createFindStore } from '../../../../../../../src/pages/recruit/applicant/components/FindApplicants/hooks/useFindApplicants.ts'

const loadAll = vi.fn<() => Promise<void>>()
const add = vi.fn<(applicantId: number) => Promise<void>>()
const remove = vi.fn<(cardId: number) => Promise<void>>()

describe('지난 지원자 찾기 store', () => {
  beforeEach(() => {
    loadAll.mockReset().mockResolvedValue()
    add.mockReset().mockResolvedValue()
    remove.mockReset().mockResolvedValue()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  it('아무것도 고르지 않고 시작하고, 적거나 골라도 서버를 부르지 않는다', () => {
    const store = createFindStore(loadAll, add, remove)
    expect(store.getState()).toMatchObject({ selected: [], query: '' })

    store.getState().search('포토')
    store.getState().toggle('포토샵')
    store.getState().toggle('일본어')

    expect(store.getState()).toMatchObject({ selected: ['포토샵', '일본어'], query: '포토' })
    expect(loadAll).not.toHaveBeenCalled()
    expect(add).not.toHaveBeenCalled()
  })

  it('보드를 받지 못하면 이유를 두고, 다시 시도해 성공하면 끝난다', async () => {
    loadAll.mockRejectedValueOnce(new ApiError(500, 'CODE', '서버 오류'))
    const store = createFindStore(loadAll, add, remove)

    await store.getState().loadBoards()
    expect(store.getState().load).toEqual({ state: 'error', message: '서버 오류' })

    await store.getState().loadBoards()
    expect(store.getState().load).toEqual({ state: 'done' })
  })

  it('추가하지 못하면 그 사람의 이유를 둔다', async () => {
    add.mockRejectedValueOnce(new ApiError(400, 'CODE', '이미 이 공고에 있는 지원자입니다'))
    const store = createFindStore(loadAll, add, remove)

    await store.getState().add(3)

    expect(store.getState().failure).toEqual({ applicantId: 3, message: '이미 이 공고에 있는 지원자입니다' })
  })

  it('취소하는 동안에는 한 번만 삭제한다', async () => {
    const store = createFindStore(loadAll, add, remove)

    const first = store.getState().cancel(40)
    expect(store.getState().canceling).toBe(true)
    await store.getState().cancel(40)
    await first

    expect(remove).toHaveBeenCalledExactlyOnceWith(40)
    expect(store.getState().canceling).toBe(false)
  })
})

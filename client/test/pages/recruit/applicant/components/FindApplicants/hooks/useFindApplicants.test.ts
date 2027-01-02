import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../../../src/api/apiError.ts'
import { createFindStore } from '../../../../../../../src/pages/recruit/applicant/components/FindApplicants/hooks/useFindApplicants.ts'

const loadAll = vi.fn<() => Promise<void>>()
const add = vi.fn<(applicantId: number) => Promise<void>>()

describe('지난 지원자 찾기 store', () => {
  beforeEach(() => {
    loadAll.mockReset().mockResolvedValue()
    add.mockReset().mockResolvedValue()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  it('아무것도 고르지 않고 시작하고, 적거나 골라도 서버를 부르지 않는다', () => {
    const store = createFindStore(loadAll, add)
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
    const store = createFindStore(loadAll, add)

    await store.getState().loadBoards()
    expect(store.getState().load).toEqual({ state: 'error', message: '서버 오류' })

    await store.getState().loadBoards()
    expect(store.getState().load).toEqual({ state: 'done' })
  })

  it('추가하지 못하면 그 사람의 이유를 둔다', async () => {
    add.mockRejectedValueOnce(new ApiError(400, 'CODE', '이미 이 공고에 있는 지원자입니다'))
    const store = createFindStore(loadAll, add)

    store.getState().ask(3, [])
    await store.getState().add(3)

    expect(store.getState().failure).toEqual({ applicantId: 3, message: '이미 이 공고에 있는 지원자입니다' })
  })

  it('물어보기만 하면 요청을 보내지 않고, "추가"하면 한 번만 보내고 닫는다', async () => {
    const store = createFindStore(loadAll, add)

    store.getState().ask(3, ['포토샵'])
    expect(store.getState().confirming).toMatchObject({ applicantId: 3 })
    expect(add).not.toHaveBeenCalled()

    const first = store.getState().add(3)
    expect(store.getState().confirming).toBeNull()
    await store.getState().add(3)
    await first

    expect(add).toHaveBeenCalledExactlyOnceWith(3)
  })

  it('"아니요"면 닫고, 그 뒤에는 추가하지 않는다', async () => {
    const store = createFindStore(loadAll, add)

    store.getState().ask(3, [])
    store.getState().dismiss()
    await store.getState().add(3)

    expect(store.getState().confirming).toBeNull()
    expect(add).not.toHaveBeenCalled()
  })

  it('한 번에 한 사람만 묻는다', async () => {
    const store = createFindStore(loadAll, add)

    store.getState().ask(3, [])
    store.getState().ask(4, [])
    await store.getState().add(3)

    expect(store.getState().confirming).toMatchObject({ applicantId: 4 })
    expect(add).not.toHaveBeenCalled()
  })

  it('다시 물으면 전에 추가하지 못한 이유를 지운다', async () => {
    add.mockRejectedValueOnce(new ApiError(400, 'CODE', '서버 오류'))
    const store = createFindStore(loadAll, add)
    store.getState().ask(3, [])
    await store.getState().add(3)

    store.getState().ask(3, [])

    expect(store.getState().failure).toBeNull()
  })

  it('고른 스킬 때문에 그 사람이 사라지면 묻던 것을 닫는다', () => {
    const store = createFindStore(loadAll, add)
    store.getState().ask(3, ['Photoshop'])

    // 가진 스킬을 고르거나 빼면 그대로다
    store.getState().toggle('photoshop')
    store.getState().toggle('photoshop')
    expect(store.getState().confirming).not.toBeNull()

    store.getState().toggle('일본어')
    expect(store.getState().confirming).toBeNull()

    // 다시 빼도 되살아나지 않는다
    store.getState().toggle('일본어')
    expect(store.getState().confirming).toBeNull()
  })
})

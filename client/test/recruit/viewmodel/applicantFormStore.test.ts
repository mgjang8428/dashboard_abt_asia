import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { emptyApplicantForm } from '../../../src/recruit/model/applicantForm.ts'
import { createApplicantEditStore, createApplicantFormStore } from '../../../src/recruit/viewmodel/applicantFormStore.ts'

const save = vi.fn<() => Promise<void>>()

const current = { ...emptyApplicantForm('2026-12-01'), name: '지원자A', desired_salary: '협의' }

function opened(name = '') {
  const store = createApplicantFormStore({ postingId: 'P-1', names: ['지원자A'], today: '2026-12-25', save })
  if (name) store.getState().change('name', name)
  return store
}

describe('applicantFormStore', () => {
  beforeEach(() => {
    save.mockReset().mockResolvedValue()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => vi.restoreAllMocks())

  it('지원일은 오늘로 시작하고, 저장에 성공하면 창을 닫는다', async () => {
    const store = opened('지원자B')
    expect(store.getState().form.applied_on).toBe('2026-12-25')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ posting_id: 'P-1', name: '지원자B' }))
    expect(store.getState()).toMatchObject({ saving: false, done: true })
  })

  it('저장하는 동안에는 다시 보내지 않고 닫지 않는다', async () => {
    let finish!: () => void
    save.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
    const store = opened('지원자B')

    const first = store.getState().submit()
    await store.getState().submit()
    store.getState().requestClose()
    expect(store.getState()).toMatchObject({ saving: true, done: false, confirming: null })
    finish()
    await first

    expect(save).toHaveBeenCalledTimes(1)
  })

  it('실패하면 입력한 값을 두고 이유를 보여준다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '마감된 공고입니다'))
    const store = opened('지원자B')

    await store.getState().submit()

    expect(store.getState()).toMatchObject({ error: '마감된 공고입니다', saving: false, done: false })
    expect(store.getState().form.name).toBe('지원자B')
  })

  it('이름이 없으면 보내지 않는다', async () => {
    const store = opened()

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().error).toBe('이름을 입력해 주세요')
  })

  it('같은 이름이 있으면 한 번 더 묻고, 취소하면 저장하지 않는다', async () => {
    const store = opened(' 지원자A ')

    await store.getState().submit()
    expect(store.getState().confirming).toBe('duplicate')
    store.getState().cancelConfirm()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ confirming: null, done: false })
  })

  it('같은 이름이어도 확인하면 저장한다', async () => {
    const store = opened('지원자A')

    await store.getState().submit()
    await store.getState().confirmDuplicate()

    expect(save).toHaveBeenCalledTimes(1)
    expect(store.getState().done).toBe(true)
  })

  it('입력한 내용이 없으면 바로 닫고, 있으면 한 번 더 묻는다', () => {
    const empty = opened()
    empty.getState().requestClose()
    expect(empty.getState().done).toBe(true)

    const store = opened('지원자B')
    store.getState().requestClose()
    expect(store.getState()).toMatchObject({ confirming: 'discard', done: false })
    store.getState().confirmDiscard()
    expect(store.getState().done).toBe(true)
  })

  it('수정 창은 바뀐 항목만 보내고 같은 이름은 묻지 않는다', async () => {
    const store = createApplicantEditStore(current, save)
    store.getState().change('name', '지원자B')

    await store.getState().submit()

    expect(save).toHaveBeenCalledExactlyOnceWith({ name: '지원자B' })
    expect(store.getState()).toMatchObject({ done: true, confirming: null })
  })

  it('수정 창에서 고친 것이 없으면 보내지 않고 닫는다', async () => {
    const store = createApplicantEditStore(current, save)
    store.getState().change('name', ' 지원자A ')

    await store.getState().submit()

    expect(save).not.toHaveBeenCalled()
    expect(store.getState().done).toBe(true)
  })

  it('수정에 실패하면 입력한 값을 두고 이유를 보여주며, 닫으려 하면 한 번 더 묻는다', async () => {
    save.mockRejectedValueOnce(new ApiError(400, 'CODE', '다른 사람이 먼저 바꿨습니다'))
    const store = createApplicantEditStore(current, save)
    store.getState().change('desired_salary', '4500')

    await store.getState().submit()
    store.getState().requestClose()

    expect(store.getState()).toMatchObject({ error: '다른 사람이 먼저 바꿨습니다', done: false, confirming: 'discard' })
    expect(store.getState().form.desired_salary).toBe('4500')
  })
})

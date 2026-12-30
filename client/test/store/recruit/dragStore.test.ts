import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARD_TYPE, createDragStore, type Transfer } from '../../../src/store/recruit/dragStore.ts'

/** 끌기의 DataTransfer를 흉내 낸다. */
function transfer(...types: string[]): Transfer {
  return { types, setData: (type) => void types.push(type) }
}

const move = vi.fn()
const card = { applicant_id: 7, stage: 'DOCUMENT' } as const

function started() {
  const store = createDragStore(move)
  const data = transfer()
  store.getState().start(card, data)
  vi.runAllTimers()
  return { store, data }
}

describe('dragStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    move.mockReset()
  })

  afterEach(() => vi.useRealTimers())

  it('끌기를 시작하는 순간에는 화면을 바꾸지 않고 다음 차례에 바꾼다', () => {
    const store = createDragStore(move)
    const data = transfer()

    store.getState().start(card, data)

    expect(store.getState().from).toBeNull()
    expect(data.types).toEqual([CARD_TYPE])
    vi.runAllTimers()
    expect(store.getState().from).toBe('DOCUMENT')
  })

  it('불합격 같은 다른 단계에 놓으면 옮기고 끌기를 끝낸다', () => {
    const { store, data } = started()

    expect(store.getState().enter('REJECTED', data)).toBe(true)
    expect(store.getState().over).toBe('REJECTED')
    expect(store.getState().drop('REJECTED', data)).toBe(true)

    expect(move).toHaveBeenCalledExactlyOnceWith(7, 'REJECTED')
    expect(store.getState()).toMatchObject({ from: null, over: null })
  })

  it('같은 단계에는 놓을 수 없고 옮기지 않는다', () => {
    const { store, data } = started()

    expect(store.getState().enter('DOCUMENT', data)).toBe(false)
    expect(store.getState().drop('DOCUMENT', data)).toBe(false)
    expect(move).not.toHaveBeenCalled()
  })

  it('다른 창에서 끌어온 글이나 파일, 끝난 뒤의 끌기는 무시한다', () => {
    const fresh = createDragStore(move)
    expect(fresh.getState().drop('ONBOARDING', transfer(CARD_TYPE))).toBe(false)

    const { store, data } = started()
    expect(store.getState().enter('ONBOARDING', transfer('text/plain', 'Files'))).toBe(false)
    store.getState().end()
    expect(store.getState().drop('ONBOARDING', data)).toBe(false)

    expect(move).not.toHaveBeenCalled()
  })

  it('올라간 자리를 벗어나면 표시를 지운다', () => {
    const { store, data } = started()
    store.getState().enter('ONBOARDING', data)

    store.getState().leave('INTERVIEW_DONE')
    expect(store.getState().over).toBe('ONBOARDING')
    store.getState().leave('ONBOARDING')

    expect(store.getState().over).toBeNull()
  })
})

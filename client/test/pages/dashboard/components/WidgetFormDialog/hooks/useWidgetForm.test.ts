import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../../../../src/api/apiError.ts'
import { createWidgetFormStore } from '../../../../../../src/pages/dashboard/components/WidgetFormDialog/hooks/useWidgetForm.ts'

describe('useWidgetForm', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each(['', '   '])('제목이 "%s"이면 보내지 않는다', async (title) => {
    const save = vi.fn()
    const close = vi.fn()

    await createWidgetFormStore(title, save).getState().submit(close)

    expect(save).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('저장하는 동안 다시 눌러도 한 번만 보내고, 성공한 뒤에 창을 닫는다', async () => {
    let finish!: () => void
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const close = vi.fn()
    const store = createWidgetFormStore('', save)
    store.getState().change('월별 인원')

    const first = store.getState().submit(close)
    await store.getState().submit(close)
    expect(store.getState().saving).toBe(true)
    expect(close).not.toHaveBeenCalled()
    finish()
    await first

    expect(save).toHaveBeenCalledExactlyOnceWith('월별 인원')
    expect(close).toHaveBeenCalledTimes(1)
    expect(store.getState().saving).toBe(false)
  })

  it.each([
    ['서버가 알려준 이유', new ApiError(400, 'CODE', '칸이 없습니다'), '칸이 없습니다'],
    ['기본 안내', new Error('실패'), '저장하지 못했습니다. 다시 시도해 주세요'],
  ])('실패하면 창을 닫지 않고 적은 내용을 두며 %s를 남긴다', async (_name, error, message) => {
    const close = vi.fn()
    const store = createWidgetFormStore('퇴사율', vi.fn().mockRejectedValue(error))

    await store.getState().submit(close)

    expect(close).not.toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ title: '퇴사율', saving: false, error: message })
  })
})

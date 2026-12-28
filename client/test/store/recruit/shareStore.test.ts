import { describe, expect, it, vi } from 'vitest'
import { copyText } from '../../../src/model/recruit/copyText.ts'
import { createShareStore } from '../../../src/store/recruit/shareStore.ts'

vi.mock('../../../src/model/recruit/copyText.ts')

describe('shareStore', () => {
  it.each([
    [true, 'copied'],
    [false, 'manual'],
  ])('복사 결과가 %s이면 상태는 %s', async (copied, status) => {
    vi.mocked(copyText).mockResolvedValue(copied)
    const store = createShareStore()

    await store.getState().share('https://example.com')

    expect(copyText).toHaveBeenCalledWith('https://example.com')
    expect(store.getState().status).toBe(status)
  })
})

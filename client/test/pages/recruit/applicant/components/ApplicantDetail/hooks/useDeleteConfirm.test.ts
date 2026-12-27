import { describe, expect, it, vi } from 'vitest'
import { createDeleteConfirmStore } from '../../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/hooks/useDeleteConfirm.ts'

describe('useDeleteConfirm', () => {
  it('확인한 뒤에만 삭제를 보내고, 취소하면 보내지 않는다', () => {
    const remove = vi.fn()
    const store = createDeleteConfirmStore(remove)

    store.getState().request()
    expect(store.getState().confirming).toBe(true)
    store.getState().cancel()
    store.getState().confirm()
    expect(remove).not.toHaveBeenCalled()

    store.getState().request()
    store.getState().confirm()
    expect(remove).toHaveBeenCalledTimes(1)
    expect(store.getState().confirming).toBe(false)
  })
})

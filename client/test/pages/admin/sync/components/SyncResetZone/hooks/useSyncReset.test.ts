import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSyncResetPreview } from '../../../../../../../src/model/admin/syncApi.ts'
import { loadInvitationCount } from '../../../../../../../src/pages/admin/sync/components/SyncResetZone/hooks/useSyncReset.ts'
import { ApiError } from '../../../../../../../src/api/apiError.ts'

vi.mock('../../../../../../../src/model/admin/syncApi.ts')

/** 응답 처리가 끝날 때까지 기다린다. */
const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('loadInvitationCount', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('지워질 면접관 초대 수를 한 번 가져온다', async () => {
    vi.mocked(getSyncResetPreview).mockResolvedValue({ invitations: 3 })
    const onLoaded = vi.fn()

    loadInvitationCount(onLoaded)
    await settle()

    expect(getSyncResetPreview).toHaveBeenCalledTimes(1)
    expect(onLoaded).toHaveBeenCalledExactlyOnceWith({ state: 'ready', count: 3 })
  })

  it.each([
    [new ApiError(400, 'CODE', '번호가 잘못된 행이 있습니다'), '번호가 잘못된 행이 있습니다'],
    [new ApiError(500, 'CODE', '서버 오류가 발생했습니다'), null],
    [new Error('timeout'), null],
  ])('가져오지 못하면 400일 때만 서버의 이유를 넘긴다 (%s)', async (error, reason) => {
    vi.mocked(getSyncResetPreview).mockRejectedValue(error)
    const onLoaded = vi.fn()

    loadInvitationCount(onLoaded)
    await settle()

    expect(onLoaded).toHaveBeenCalledExactlyOnceWith({ state: 'error', reason })
  })

  it.each([
    ['성공', () => Promise.resolve({ invitations: 3 })],
    ['실패', () => Promise.reject(new Error('실패'))],
  ])('창을 닫은 뒤에 온 응답(%s)은 버린다', async (_name, respond) => {
    vi.mocked(getSyncResetPreview).mockImplementation(respond)
    const onLoaded = vi.fn()

    loadInvitationCount(onLoaded)()
    await settle()

    expect(onLoaded).not.toHaveBeenCalled()
  })
})

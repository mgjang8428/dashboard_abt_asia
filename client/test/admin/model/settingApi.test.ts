import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSetting, updateSetting } from '../../../src/admin/model/settingApi.ts'
import { ApiError } from '../../../src/api/apiError.ts'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'

vi.mock('../../../src/api/callServer.ts')

describe('settingApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('설정을 토큰과 함께 받는다', async () => {
    const setting = { log_debug: false, log_info: true }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: setting })

    await expect(getSetting()).resolves.toEqual(setting)
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/admin/settings', token: 'a' }),
    )
  })

  it('두 값을 모두 data로 보내고, 바뀐 설정을 받는다', async () => {
    const setting = { log_debug: true, log_info: false }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: setting })

    await expect(updateSetting(setting)).resolves.toEqual(setting)
    expect(vi.mocked(callServer).mock.calls[0][0]).toStrictEqual({
      method: 'PUT',
      url: '/admin/settings',
      data: setting,
      token: 'a',
    })
  })

  it('거부되면 서버의 안내를 담은 ApiError를 던진다', async () => {
    const message = '관리자만 쓸 수 있습니다'
    vi.mocked(callServer).mockResolvedValue({ status: 403, data: { code: 'CODE', message } })

    await expect(getSetting()).rejects.toThrow(new ApiError(403, 'CODE', message))
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAiSetting, isAiEnabled, updateAiSetting, type AiSetting } from '../../src/model/aiProvider.ts'
import { callServer } from '../../src/api/callServer.ts'
import { tokenStore } from '../../src/api/tokenStore.ts'

vi.mock('../../src/api/callServer.ts')

const setting: AiSetting = { enabled: true, provider: 'gemini', available: ['gemini'] }

describe('aiProvider', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: setting })
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('AI 설정을 받는다', async () => {
    await expect(getAiSetting()).resolves.toEqual(setting)
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/admin/settings/ai', token: 'a' }),
    )
  })

  it.each([{ enabled: false }, { provider: 'claude' as const }])('바꾸는 값 하나만 보낸다: %o', async (change) => {
    await expect(updateAiSetting(change)).resolves.toEqual(setting)
    expect(vi.mocked(callServer).mock.calls[0][0]).toStrictEqual({
      method: 'PUT',
      url: '/admin/settings/ai',
      data: change,
      token: 'a',
    })
  })

  it.each([
    ['스위치가 켜져 있고 고른 AI의 키가 있음', {}, true],
    ['스위치가 꺼짐', { enabled: false }, false],
    ['고른 AI가 없음', { provider: null }, false],
    ['고른 AI의 키만 없음', { provider: 'claude' as const }, false],
    ['키가 하나도 없음', { available: [] }, false],
  ])('%s', (_name, change, expected) => {
    expect(isAiEnabled({ ...setting, ...change })).toBe(expected)
  })
})

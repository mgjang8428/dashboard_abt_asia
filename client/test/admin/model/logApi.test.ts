import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAllLogs, deleteLogs, getLogDates, getLogs } from '../../../src/admin/model/logApi.ts'
import { ApiError } from '../../../src/api/apiError.ts'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'

vi.mock('../../../src/api/callServer.ts')

describe('logApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('로그가 있는 날짜를 토큰과 함께 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: ['2026-12-24'] })

    await expect(getLogDates()).resolves.toEqual(['2026-12-24'])
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/admin/logs/dates', token: 'a' }),
    )
  })

  it.each([
    ['날짜만', { level: null, before: null }, { date: '2026-12-24' }],
    ['레벨과 이어 볼 순번까지', { level: 'WARN' as const, before: 3 }, { date: '2026-12-24', level: 'WARN', before: '3' }],
  ])('%s 문자열 params로 보내고, 고르지 않은 값은 키도 보내지 않는다', async (_name, query, params) => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { logs: [] } })

    await expect(getLogs({ date: '2026-12-24', ...query })).resolves.toEqual({ logs: [] })
    expect(vi.mocked(callServer).mock.calls[0][0]).toStrictEqual({ method: 'GET', url: '/admin/logs', params, token: 'a' })
  })

  it('삭제할 날짜를 params로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: null })

    await expect(deleteLogs('2026-12-24')).resolves.toBeUndefined()
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'DELETE', url: '/admin/logs', params: { date: '2026-12-24' } }),
    )
  })

  it('전체 삭제는 날짜 없이 따로 있는 주소로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: null })

    await expect(deleteAllLogs()).resolves.toBeUndefined()
    expect(vi.mocked(callServer).mock.calls[0][0]).toStrictEqual({
      method: 'DELETE',
      url: '/admin/logs/all',
      params: undefined,
      token: 'a',
    })
  })

  it('거부되면 서버의 안내를 담은 ApiError를 던진다', async () => {
    const message = 'date이(가) 올바르지 않습니다'
    vi.mocked(callServer).mockResolvedValue({ status: 400, data: { code: 'CODE', message } })

    await expect(deleteLogs('x')).rejects.toThrow(new ApiError(400, 'CODE', message))
  })
})

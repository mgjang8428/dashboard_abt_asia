import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../src/api/api.ts'
import { ApiError } from '../../src/api/apiError.ts'
import { callServer } from '../../src/api/callServer.ts'
import { tokenStore } from '../../src/api/tokenStore.ts'
import type { ApiRequest, ApiResponse } from '../../src/api/types.ts'

vi.mock('../../src/api/callServer.ts')

const unauthenticated: ApiResponse = {
  status: 401,
  data: { code: 'UNAUTHENTICATED', message: '다시 로그인해 주세요' },
}

describe('api', () => {
  /** 지금 서버가 받아 주는 토큰. */
  let valid: { accessToken: string; refreshToken: string }
  let calls: ApiRequest[]
  let count: number

  /** 토큰을 확인하고, 갱신하면 두 토큰을 바꾸는 가짜 서버. */
  function respond(request: ApiRequest): ApiResponse {
    if (request.url === '/auth/refresh') {
      if ((request.data as { refreshToken: string }).refreshToken !== valid.refreshToken) {
        return unauthenticated
      }
      count += 1
      valid = { accessToken: `access-${count}`, refreshToken: `refresh-${count}` }
      return { status: 200, data: valid }
    }
    return request.token === valid.accessToken ? { status: 200, data: request.url } : unauthenticated
  }

  beforeEach(() => {
    count = 1
    calls = []
    valid = { accessToken: 'access-1', refreshToken: 'refresh-1' }
    tokenStore.getState().setTokens(valid)
    vi.mocked(callServer).mockReset().mockImplementation(async (request) => {
      calls.push(request)
      return respond(request)
    })
  })

  const urls = () => calls.map((call) => call.url)
  /** AccessToken만 만료시킨다. */
  const expire = () => {
    valid = { ...valid, accessToken: 'expired' }
  }

  it('AccessToken을 담아 부른다', async () => {
    expect(await api.get('/items', { page: '1' })).toEqual({ status: 200, data: '/items' })
    expect(calls).toEqual([{ method: 'GET', url: '/items', params: { page: '1' }, token: 'access-1' }])
  })

  it('에러 응답이면 status, code, message를 담은 ApiError를 던진다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 403, data: { code: 'FORBIDDEN', message: '안 됩니다' } })

    const error = await api.get('/items').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN', message: '안 됩니다' })
  })

  it('AccessToken이 만료되면 갱신하고 같은 요청을 새 토큰으로 다시 보낸다', async () => {
    expire()

    expect(await api.post('/items', { name: 'a' })).toEqual({ status: 200, data: '/items' })
    expect(urls()).toEqual(['/items', '/auth/refresh', '/items'])
    expect(calls[2]).toEqual({ method: 'POST', url: '/items', data: { name: 'a' }, token: 'access-2' })
    expect(tokenStore.getState().tokens).toEqual(valid)
  })

  it('여러 요청이 동시에 만료돼도 갱신은 한 번만 한다', async () => {
    expire()

    const responses = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')])

    expect(responses.map((response) => response.data)).toEqual(['/a', '/b', '/c'])
    expect(urls().filter((url) => url === '/auth/refresh')).toHaveLength(1)
  })

  it('갱신이 끝난 뒤에 늦게 온 401은 새 토큰으로 다시 보내기만 한다', async () => {
    expire()
    let answerLate = () => {}
    vi.mocked(callServer).mockImplementationOnce((request) => {
      calls.push(request)
      return new Promise((resolve) => {
        answerLate = () => resolve(unauthenticated)
      })
    })
    const late = api.get('/late')
    await api.get('/first')

    answerLate()

    expect((await late).data).toBe('/late')
    expect(urls().filter((url) => url === '/auth/refresh')).toHaveLength(1)
  })

  it('갱신도 401이면 토큰을 지우고 다시 보내지 않는다', async () => {
    valid = { accessToken: 'other', refreshToken: 'other' }

    await expect(api.get('/items')).rejects.toMatchObject({ status: 401 })
    expect(urls()).toEqual(['/items', '/auth/refresh'])
    expect(tokenStore.getState().tokens).toBeNull()
  })

  it.each([
    ['서버 에러', async () => ({ status: 500, data: { code: 'INTERNAL', message: '서버 오류가 발생했습니다' } })],
    ['통신 실패', async () => Promise.reject(new Error('연결 끊김'))],
  ])('갱신이 %s로 실패하면 토큰을 남기고, 다음 요청에서 다시 갱신할 수 있다', async (_name, fail) => {
    expire()
    vi.mocked(callServer).mockResolvedValueOnce(unauthenticated).mockImplementationOnce(fail)

    await expect(api.get('/items')).rejects.toThrow()
    expect(tokenStore.getState().tokens?.refreshToken).toBe('refresh-1')
    expect((await api.get('/items')).status).toBe(200)
  })

  it('새 토큰으로도 401이면 더 갱신하지 않고 에러를 낸다', async () => {
    vi.mocked(callServer).mockImplementation(async (request) => {
      calls.push(request)
      return request.url === '/auth/refresh' ? respond(request) : unauthenticated
    })

    await expect(api.get('/items')).rejects.toMatchObject({ status: 401 })
    expect(urls()).toEqual(['/items', '/auth/refresh', '/items'])
  })

  it('갱신을 기다리는 동안 로그아웃하면 새 토큰을 저장하지 않는다', async () => {
    expire()
    vi.mocked(callServer).mockResolvedValueOnce(unauthenticated).mockImplementationOnce(async (request) => {
      tokenStore.getState().clear()
      return respond(request)
    })

    await expect(api.get('/items')).rejects.toMatchObject({ status: 401 })
    expect(tokenStore.getState().tokens).toBeNull()
  })

  it('anonymous 요청은 토큰을 보내지 않고 401이어도 갱신하지 않는다', async () => {
    await expect(api.post('/auth/login', { code: 'c' }, { anonymous: true })).rejects.toMatchObject({ status: 401 })
    expect(calls).toEqual([{ method: 'POST', url: '/auth/login', data: { code: 'c' } }])
  })

  it('토큰이 없으면 갱신하지 않는다', async () => {
    tokenStore.getState().clear()

    await expect(api.get('/items')).rejects.toMatchObject({ status: 401 })
    expect(urls()).toEqual(['/items'])
  })
})

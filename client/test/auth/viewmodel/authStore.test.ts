import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import type { ApiRequest, ApiResponse } from '../../../src/api/types.ts'
import { createLoginState, takeLoginRedirect } from '../../../src/auth/model/loginRedirect.ts'
import { useAuthStore } from '../../../src/auth/viewmodel/authStore.ts'

vi.mock('../../../src/api/callServer.ts')
vi.mock('../../../src/auth/model/loginRedirect.ts')

const me = { email: 'fred@example.com', is_admin: false, role_name: '일반', menus: ['recruit'], employee: null }
const tokens = { accessToken: 'a', refreshToken: 'r' }
const error = (status: number, message: string): ApiResponse => ({ status, data: { code: 'CODE', message } })

describe('authStore', () => {
  /** API별 응답. 테스트마다 필요한 것만 바꾼다. */
  let responses: Record<string, ApiResponse | Error>
  let calls: ApiRequest[]

  beforeEach(() => {
    calls = []
    responses = {
      '/auth/url': { status: 200, data: { url: 'https://google.example.com' } },
      '/auth/login': { status: 200, data: tokens },
      '/auth/refresh': error(401, '다시 로그인해 주세요'),
      '/auth/logout': { status: 200, data: null },
      '/me': { status: 200, data: me },
    }
    vi.mocked(callServer).mockImplementation(async (request) => {
      calls.push(request)
      const response = responses[request.url]
      if (response instanceof Error) {
        throw response
      }
      return response
    })
    vi.mocked(createLoginState).mockReturnValue('state-1')
    vi.mocked(takeLoginRedirect).mockResolvedValue({ type: 'none' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    useAuthStore.setState(useAuthStore.getInitialState())
    tokenStore.getState().clear()
  })

  afterEach(() => vi.restoreAllMocks())

  const state = () => useAuthStore.getState()
  const urls = () => calls.map((call) => call.url)
  const loggedOut = (message: string | null) => ({
    status: 'loggedOut',
    me: null,
    loginUrl: 'https://google.example.com',
    message,
  })

  it('처음 접속하면 로그인 화면에 Google 로그인 주소를 준비한다', async () => {
    await state().start()

    expect(state()).toMatchObject(loggedOut(null))
    expect(calls).toMatchObject([{ url: '/auth/url', params: { state: 'state-1' } }])
  })

  it('Google에서 돌아오면 로그인하고 내 정보를 가져온다', async () => {
    vi.mocked(takeLoginRedirect).mockResolvedValue({ type: 'success', code: 'c' })

    await state().start()

    expect(state()).toMatchObject({ status: 'loggedIn', me })
    expect(calls).toMatchObject([{ url: '/auth/login', data: { code: 'c' } }, { url: '/me', token: 'a' }])
    expect(tokenStore.getState().tokens).toEqual(tokens)
  })

  it('보관한 토큰이 있으면 로그인 화면 없이 들어간다', async () => {
    tokenStore.getState().setTokens(tokens)

    await state().start()

    expect(state()).toMatchObject({ status: 'loggedIn', me })
    expect(urls()).toEqual(['/me'])
  })

  it('취소했거나 state가 다르면 로그인하지 않고 안내한다', async () => {
    vi.mocked(takeLoginRedirect).mockResolvedValue({ type: 'failure' })

    await state().start()

    expect(state()).toMatchObject(loggedOut('로그인하지 못했습니다. 다시 시도해 주세요'))
    expect(urls()).toEqual(['/auth/url'])
  })

  it.each([
    [403, '등록되지 않은 계정입니다: a@example.com'],
    [401, '다시 로그인해 주세요'],
  ])('로그인이 %i로 거부되면 서버의 안내와 함께 로그인 화면을 보여준다', async (status, message) => {
    vi.mocked(takeLoginRedirect).mockResolvedValue({ type: 'success', code: 'c' })
    responses['/auth/login'] = error(status, message)

    await state().start()

    expect(state()).toMatchObject(loggedOut(message))
  })

  it('보관한 토큰이 만료됐으면 지우고 로그인 화면을 보여준다', async () => {
    tokenStore.getState().setTokens(tokens)
    responses['/me'] = error(401, '다시 로그인해 주세요')

    await state().start()

    expect(state()).toMatchObject(loggedOut('다시 로그인해 주세요'))
    expect(tokenStore.getState().tokens).toBeNull()
  })

  it.each([
    ['서버 에러', error(500, '서버 오류가 발생했습니다')],
    ['통신 실패', new Error('연결 끊김')],
  ])('%s면 토큰을 남기고 에러 화면을 보여주며, 다시 시도할 수 있다', async (_name, response) => {
    tokenStore.getState().setTokens(tokens)
    responses['/me'] = response

    await state().start()
    expect(state().status).toBe('error')

    responses['/me'] = { status: 200, data: me }
    await state().start()
    expect(state()).toMatchObject({ status: 'loggedIn', me })
  })

  it('로그인 주소를 받지 못하면 에러 화면을 보여준다', async () => {
    responses['/auth/url'] = new Error('연결 끊김')

    await state().start()

    expect(state().status).toBe('error')
  })

  it.each([
    ['성공', { status: 200, data: null }],
    ['실패', new Error('연결 끊김')],
  ])('로그아웃하면 서버 호출이 %s해도 토큰을 지우고 안내 없이 로그인 화면을 보여준다', async (_name, response) => {
    tokenStore.getState().setTokens(tokens)
    await state().start()
    responses['/auth/logout'] = response

    await state().logout()

    expect(calls).toContainEqual(expect.objectContaining({ url: '/auth/logout', token: 'a' }))
    expect(tokenStore.getState().tokens).toBeNull()
    expect(state()).toMatchObject(loggedOut(null))
    expect(urls().filter((url) => url === '/auth/url')).toHaveLength(1)
  })

  it('쓰는 도중에 토큰이 만료되면 안내와 함께 로그인 화면을 보여준다', async () => {
    tokenStore.getState().setTokens(tokens)
    await state().start()

    tokenStore.getState().clear()

    await vi.waitFor(() => expect(state()).toMatchObject(loggedOut('다시 로그인해 주세요')))
  })
})

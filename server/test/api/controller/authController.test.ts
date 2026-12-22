import { beforeEach, describe, expect, it } from 'vitest'
import * as authController from '../../../src/api/controller/authController.ts'
import type { ApiRequest } from '../../../src/api/types.ts'
import { container } from '../../../src/config/container.ts'
import { IdToken } from '../../../src/domain/auth/entity/idToken.ts'
import type { Tokens } from '../../../src/domain/auth/service/sessionService.ts'
import { serverApi } from '../../../src/main.ts'
import { registerFakes, type fakeGoogleOAuth } from '../../support/fakes.ts'

describe('authController', () => {
    beforeEach(() => {
        const { accountService, googleOAuthRepository } = registerFakes(container).cradle
        const { idTokens } = googleOAuthRepository as ReturnType<typeof fakeGoogleOAuth>
        accountService.create('fred@example.com')
        for (const [code, email] of [['fred', 'fred@example.com'], ['nobody', 'nobody@example.com']]) {
            idTokens.set(code, new IdToken({
                iss: 'https://accounts.google.com',
                aud: 'client-id',
                exp: new Date('2026-12-31T00:00:00Z').getTime() / 1000,
                sub: `sub-${code}`,
                email,
                email_verified: true,
            }))
        }
    })

    it('로그인하지 않아도 로그인 주소를 받는다', () => {
        expect(serverApi({ method: 'GET', url: '/auth/url', params: { state: 'abc' } })).toEqual({
            status: 200,
            data: { url: 'https://google.example.com/auth?state=abc' },
        })
    })

    it('등록된 계정으로 로그인하면 두 토큰만 돌려준다', () => {
        const response = serverApi({ method: 'POST', url: '/auth/login', data: { code: 'fred' } })

        expect(response).toEqual({
            status: 200,
            data: { accessToken: expect.any(String), refreshToken: expect.any(String) },
        })
        const { accessToken } = response.data as Tokens
        expect(container.cradle.sessionService.findAccount(accessToken)?.email).toBe('fred@example.com')
    })

    it('AccessToken 없이 갱신해 새 토큰을 받고, 잘못된 RefreshToken이면 401이다', () => {
        const { refreshToken } = container.cradle.authService.login('fred')

        const response = serverApi({ method: 'POST', url: '/auth/refresh', data: { refreshToken } })

        expect(response.status).toBe(200)
        const { accessToken } = response.data as Tokens
        expect(container.cradle.sessionService.findAccount(accessToken)?.email).toBe('fred@example.com')
        expect(serverApi({ method: 'POST', url: '/auth/refresh', data: { refreshToken: 'wrong' } }).status).toBe(401)
    })

    it.each([
        ['nobody', 403, { code: 'FORBIDDEN', message: '등록되지 않은 계정입니다: nobody@example.com' }],
        ['wrong', 401, { code: 'UNAUTHENTICATED', message: '다시 로그인해 주세요' }],
    ])('로그인할 수 없으면 에러 응답을 돌려준다 (%s → %i)', (code, status, data) => {
        expect(serverApi({ method: 'POST', url: '/auth/login', data: { code } })).toEqual({ status, data })
    })

    it.each<ApiRequest>([
        { method: 'GET', url: '/auth/url' },
        { method: 'GET', url: '/auth/url', params: { state: '' } },
        { method: 'POST', url: '/auth/login' },
        { method: 'POST', url: '/auth/login', data: null },
        { method: 'POST', url: '/auth/login', data: { code: '' } },
        { method: 'POST', url: '/auth/login', data: { code: { a: 1 } } },
        { method: 'POST', url: '/auth/refresh' },
        { method: 'POST', url: '/auth/refresh', data: { refreshToken: 1 } },
    ])('필요한 값이 없거나 문자열이 아니면 400이다 (%j)', (request) => {
        expect(serverApi(request).status).toBe(400)
    })

    // 인증 필터가 아직 모든 요청을 막으므로 controller를 직접 부른다
    it('로그아웃하면 그 토큰으로 계정을 찾을 수 없다', () => {
        const { authService, sessionService } = container.cradle
        const { accessToken } = authService.login('fred')

        expect(authController.logout({ method: 'POST', url: '/auth/logout', token: accessToken }, { account: null }))
            .toEqual({ status: 200, data: null })
        expect(sessionService.findAccount(accessToken)).toBeNull()
    })

    it('로그인하지 않으면 로그아웃은 401이다', () => {
        expect(serverApi({ method: 'POST', url: '/auth/logout' }).status).toBe(401)
    })
})

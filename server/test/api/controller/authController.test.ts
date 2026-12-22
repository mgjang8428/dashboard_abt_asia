import { beforeEach, describe, expect, it } from 'vitest'
import * as authController from '../../../src/api/controller/authController.ts'
import type { ApiRequest } from '../../../src/api/types.ts'
import { container } from '../../../src/config/container.ts'
import { IdToken } from '../../../src/domain/auth/entity/idToken.ts'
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

    it('등록된 계정으로 로그인하면 토큰만 돌려준다', () => {
        const response = serverApi({ method: 'POST', url: '/auth/login', data: { code: 'fred' } })

        expect(response).toEqual({ status: 200, data: { token: expect.any(String) } })
        const { token } = response.data as { token: string }
        expect(container.cradle.authService.findAccount(token)?.email).toBe('fred@example.com')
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
    ])('필요한 값이 없거나 문자열이 아니면 400이다 (%j)', (request) => {
        expect(serverApi(request).status).toBe(400)
    })

    // 인증 필터가 아직 모든 요청을 막으므로 controller를 직접 부른다
    it('로그아웃하면 그 토큰으로 계정을 찾을 수 없다', () => {
        const { authService } = container.cradle
        const token = authService.login('fred')

        expect(authController.logout({ method: 'POST', url: '/auth/logout', token }, { account: null }))
            .toEqual({ status: 200, data: null })
        expect(authService.findAccount(token)).toBeNull()
    })

    it('로그인하지 않으면 로그아웃은 401이다', () => {
        expect(serverApi({ method: 'POST', url: '/auth/logout' }).status).toBe(401)
    })
})

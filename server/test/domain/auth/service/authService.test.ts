import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ForbiddenError, UnauthenticatedError } from '../../../../src/common/errors.ts'
import type { Account } from '../../../../src/domain/account/entity/account.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import { IdToken } from '../../../../src/domain/auth/entity/idToken.ts'
import type { AuthService } from '../../../../src/domain/auth/service/authService.ts'
import { createTestContainer, type fakeGoogleOAuth, type fakeSessionRepository } from '../../../support/fakes.ts'

describe('authService', () => {
    let accountService: AccountService
    let service: AuthService
    let rows: () => unknown
    let sessions: Map<string, number>
    let idTokens: Map<string, IdToken>
    let account: Account

    beforeEach(() => {
        const { cradle } = createTestContainer()
        accountService = cradle.accountService
        service = cradle.authService
        rows = () => cradle.accountSheet.read().rows
        sessions = (cradle.sessionRepository as ReturnType<typeof fakeSessionRepository>).sessions
        idTokens = (cradle.googleOAuthRepository as ReturnType<typeof fakeGoogleOAuth>).idTokens
        account = accountService.create('fred@example.com')
    })

    afterEach(() => vi.restoreAllMocks())

    /** Google에서 이 내용의 ID 토큰을 받아 로그인한다. */
    function login(fields: Partial<IdToken> = {}): string {
        idTokens.set('code', new IdToken({
            iss: 'https://accounts.google.com',
            aud: 'client-id',
            exp: new Date('2026-12-31T00:00:00Z').getTime() / 1000,
            sub: 'google-sub-1',
            email: 'fred@example.com',
            email_verified: true,
            ...fields,
        }))
        return service.login('code')
    }

    /** 403으로 거부되고 시트와 세션이 그대로인지 확인한다. */
    function expectRejected(fields: Partial<IdToken> = {}): void {
        const before = rows()
        const sessionCount = sessions.size

        expect(() => login(fields)).toThrow(ForbiddenError)
        expect(rows()).toEqual(before)
        expect(sessions.size).toBe(sessionCount)
    }

    describe('login', () => {
        it('첫 로그인이면 메일로 찾아(대소문자 무시) sub를 저장하고 세션을 만든다', () => {
            const token = login({ email: 'Fred@Example.com' })

            expect(service.findAccount(token)?.account_num).toBe(account.account_num)
            expect(accountService.findByEmail('fred@example.com')?.sub).toBe('google-sub-1')
        })

        it('두 번째부터는 sub로 찾고 시트를 바꾸지 않는다', () => {
            login()
            const before = rows()

            const token = login()

            expect(service.findAccount(token)?.account_num).toBe(account.account_num)
            expect(rows()).toEqual(before)
        })

        it('Google 계정의 메일이 바뀌어도 sub가 같으면 로그인되고 저장된 메일은 그대로다', () => {
            login()

            const token = login({ email: 'fred.new@example.com' })

            expect(service.findAccount(token)?.email).toBe('fred@example.com')
        })

        it('바뀐 메일이 다른 계정의 메일이어도 sub로 찾은 계정으로 로그인된다', () => {
            login()
            accountService.create('jane@example.com')

            expect(service.findAccount(login({ email: 'jane@example.com' }))?.account_num).toBe(account.account_num)
        })

        it('등록되지 않은 계정은 메일을 담아 거부한다', () => {
            expectRejected({ email: 'nobody@example.com' })
            expect(() => login({ email: 'nobody@example.com' })).toThrow('등록되지 않은 계정입니다: nobody@example.com')
        })

        it('같은 메일에 다른 sub가 저장돼 있으면 거부한다', () => {
            login()

            expectRejected({ sub: 'google-sub-2' })
        })

        it('삭제된 계정은 sub가 저장돼 있어도 거부한다', () => {
            login()
            accountService.softDelete(account.account_num!)

            expectRejected()
        })

        it('메일을 확인하지 않은 토큰은 등록된 메일이어도 거부한다', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

            expectRejected({ email_verified: false })
            expect(warn).toHaveBeenCalledWith('ID 토큰 확인 실패: email_verified')
        })

        it('다른 클라이언트의 토큰이나 만료된 토큰은 거부한다', () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {})

            expectRejected({ aud: 'other-client-id' })
            expectRejected({ exp: 1 })
        })

        it('code 교환에 실패하면 로그인하지 않는다', () => {
            expect(() => service.login('wrong')).toThrow(UnauthenticatedError)
            expect(sessions.size).toBe(0)
        })
    })

    describe('findAccount', () => {
        it('없는 토큰이면 null이다', () => {
            expect(service.findAccount('wrong')).toBeNull()
        })

        it('로그인한 뒤 계정이 삭제되면 null이다', () => {
            const token = login()
            accountService.softDelete(account.account_num!)

            expect(service.findAccount(token)).toBeNull()
        })
    })

    it('로그아웃하면 그 세션만 지운다', () => {
        const first = login()
        const second = login()

        service.logout(first)

        expect(service.findAccount(first)).toBeNull()
        expect(service.findAccount(second)).not.toBeNull()
    })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ForbiddenError, UnauthenticatedError } from '../../../../src/common/errors.ts'
import type { AccountResult } from '../../../../src/domain/account/dto/accountDto.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import { IdToken } from '../../../../src/domain/auth/entity/idToken.ts'
import type { AuthService } from '../../../../src/domain/auth/service/authService.ts'
import type { TokenResult } from '../../../../src/domain/auth/dto/authDto.ts'
import type { SessionService } from '../../../../src/domain/auth/service/sessionService.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import { beforeNextLock, createAccount, createTestContainer, takeLogs, writeStatus, type fakeGoogleOAuth } from '../../../support/fakes.ts'

describe('authService', () => {
    let cradle: Cradle
    let accountService: AccountService
    let service: AuthService
    let rows: () => unknown
    let sessionService: SessionService
    let sessions: () => unknown[]
    let idTokens: Map<string, IdToken>
    let account: AccountResult

    beforeEach(() => {
        cradle = createTestContainer().cradle
        accountService = cradle.accountService
        service = cradle.authService
        rows = () => cradle.accountSheet.read().rows
        sessionService = cradle.sessionService
        sessions = () => cradle.sessionSheet.read().rows
        idTokens = (cradle.googleOAuthRepository as ReturnType<typeof fakeGoogleOAuth>).idTokens
        account = createAccount(cradle, 'fred@example.com')
    })

    afterEach(() => vi.restoreAllMocks())

    /** Google에서 이 내용의 ID 토큰을 받아 로그인한다. */
    function login(fields: Partial<IdToken> = {}): TokenResult {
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
        const sessionCount = sessions().length

        expect(() => login(fields)).toThrow(ForbiddenError)
        expect(rows()).toEqual(before)
        expect(sessions().length).toBe(sessionCount)
    }

    describe('로그', () => {
        beforeEach(() => {
            for (const method of ['info', 'warn'] as const) {
                vi.spyOn(console, method).mockImplementation(() => {})
            }
        })

        /** 로그인해 보고 남은 로그를 꺼낸다. */
        function loginLogs(fields: Partial<IdToken> = {}): [string, string][] {
            cradle.logger.take()
            try {
                login(fields)
            } catch (error) {
                expect(error).toBeInstanceOf(ForbiddenError)
            }
            return takeLogs(cradle)
        }

        it('첫 로그인과 다음 로그인 모두 INFO 하나만 남긴다', () => {
            expect(loginLogs()).toEqual([['INFO', '로그인']])
            expect(loginLogs()).toEqual([['INFO', '로그인']])
        })

        it.each([
            ['등록되지 않은 메일', { email: 'nobody@example.com' }, '로그인 거부: 등록되지 않은 계정'],
            ['확인하지 않은 메일', { email_verified: false }, '로그인 거부: ID 토큰 확인 실패(email_verified)'],
            ['여러 항목이 잘못된 토큰', { aud: 'other', exp: 1 }, '로그인 거부: ID 토큰 확인 실패(aud, exp)'],
        ])('%s은 WARN 하나만 남긴다', (_name, fields, message) => {
            expect(loginLogs(fields)).toEqual([['WARN', message]])
        })

        it('다른 sub가 저장된 계정은 등록되지 않은 계정으로 남긴다', () => {
            login()

            expect(loginLogs({ sub: 'google-sub-2' })).toEqual([['WARN', '로그인 거부: 등록되지 않은 계정']])
        })

        it.each([false, true])('차단된 계정은 WARN 하나만 남긴다 (로그인한 적 %s)', (loggedIn) => {
            if (loggedIn) {
                login()
            }
            writeStatus(cradle, account.account_id, '차단')

            expect(loginLogs()).toEqual([['WARN', '로그인 거부: 차단된 계정']])
        })

        it('첫 로그인을 저장하기 직전에 차단되면 WARN 하나만 남긴다', () => {
            beforeNextLock(cradle.lock, () => writeStatus(cradle, account.account_id, '차단'))

            expect(loginLogs()).toEqual([['WARN', '로그인 거부: 차단된 계정']])
        })

        it('code 교환에 실패하면 남기지 않는다', () => {
            cradle.logger.take()

            expect(() => service.login('wrong')).toThrow(UnauthenticatedError)
            expect(takeLogs(cradle)).toEqual([])
        })

        it('세션 저장에 실패하면 로그인 로그가 없다', () => {
            vi.spyOn(cradle.sessionSheet, 'insert').mockImplementation(() => { throw new Error('저장 실패') })
            cradle.logger.take()

            expect(() => login()).toThrow('저장 실패')
            expect(takeLogs(cradle)).toEqual([])
        })
    })

    describe('login', () => {
        it('첫 로그인이면 메일로 찾아(대소문자 무시) sub를 저장하고 세션을 만든다', () => {
            const { accessToken } = login({ email: 'Fred@Example.com' })

            expect(sessionService.findAccount(accessToken)?.account_id).toBe(account.account_id)
            expect(accountService.findByEmail('fred@example.com')?.sub).toBe('google-sub-1')
        })

        it('두 번째부터는 sub로 찾고 시트를 바꾸지 않는다', () => {
            login()
            const before = rows()

            const { accessToken } = login()

            expect(sessionService.findAccount(accessToken)?.account_id).toBe(account.account_id)
            expect(rows()).toEqual(before)
        })

        it('Google 계정의 메일이 바뀌어도 sub가 같으면 로그인되고 저장된 메일은 그대로다', () => {
            login()

            const { accessToken } = login({ email: 'fred.new@example.com' })

            expect(sessionService.findAccount(accessToken)?.email).toBe('fred@example.com')
        })

        it('바뀐 메일이 다른 계정의 메일이어도 sub로 찾은 계정으로 로그인된다', () => {
            login()
            createAccount(cradle, 'jane@example.com')

            expect(sessionService.findAccount(login({ email: 'jane@example.com' }).accessToken)?.account_id).toBe(account.account_id)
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
            accountService.softDelete(account.account_id)

            expectRejected()
        })

        it.each(['차단', '', '활성화'])('상태가 활성이 아니면(%j) 거부하고, 첫 로그인이어도 sub를 저장하지 않는다', (status) => {
            writeStatus(cradle, account.account_id, status)

            expectRejected()
            expect(() => login()).toThrow('차단된 계정입니다: fred@example.com')
            expect(accountService.findById(account.account_id)?.sub).toBe('')
        })

        it('첫 로그인을 저장하기 직전에 메일이 바뀌면 거부하고 sub를 저장하지 않는다', () => {
            const admin = createAccount(cradle, 'admin@example.com', 1)
            const command = { name: '새사람', email: 'new@example.com', corporation: '', team: '', part: '', requester_id: admin.account_id }
            beforeNextLock(cradle.lock, () => accountService.updateCustomUser({ ...command, account_id: account.account_id }))

            expect(() => login()).toThrow('등록되지 않은 계정입니다: fred@example.com')
            expect(accountService.findById(account.account_id)).toMatchObject({ email: 'new@example.com', sub: '' })
        })

        it('첫 로그인을 저장하기 직전에 차단되면 거부하고 sub를 저장하지 않는다', () => {
            beforeNextLock(cradle.lock, () => writeStatus(cradle, account.account_id, '차단'))

            expect(() => login()).toThrow('차단된 계정입니다')
            expect(accountService.findById(account.account_id)?.sub).toBe('')
        })

        it('로그인한 적이 있어도 차단되면 거부한다', () => {
            login()
            writeStatus(cradle, account.account_id, '차단')

            expectRejected()
        })

        it('메일을 확인하지 않은 토큰은 등록된 메일이어도 거부한다', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

            expectRejected({ email_verified: false })
            expect(warn).toHaveBeenCalledWith('로그인 거부: ID 토큰 확인 실패(email_verified)')
        })

        it('다른 클라이언트의 토큰이나 만료된 토큰은 거부한다', () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {})

            expectRejected({ aud: 'other-client-id' })
            expectRejected({ exp: 1 })
        })

        it('code 교환에 실패하면 로그인하지 않는다', () => {
            expect(() => service.login('wrong')).toThrow(UnauthenticatedError)
            expect(sessions().length).toBe(0)
        })
    })
})

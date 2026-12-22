import { asValue } from 'awilix/browser'
import { beforeEach, describe, expect, it } from 'vitest'
import { UnauthenticatedError } from '../../../../src/common/errors.ts'
import type { Lock } from '../../../../src/common/lock/scriptLock.ts'
import type { SheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import type { AccountService } from '../../../../src/domain/account/service/accountService.ts'
import type { SessionService } from '../../../../src/domain/auth/service/sessionService.ts'
import { createTestContainer, watchLock, type fakeAccessTokenRepository } from '../../../support/fakes.ts'

const SECOND = 1000
const HOUR = 60 * 60 * SECOND

describe('sessionService', () => {
    let service: SessionService
    let accountService: AccountService
    let sheet: SheetClient
    let lock: Lock
    let accessTokens: ReturnType<typeof fakeAccessTokenRepository>
    let accountNum: number
    let current: number

    beforeEach(() => {
        current = new Date('2026-12-23T01:00:00Z').getTime()
        const { cradle } = createTestContainer().register({ now: asValue(() => new Date(current)) })
        service = cradle.sessionService
        accountService = cradle.accountService
        sheet = cradle.sessionSheet
        lock = cradle.lock
        accessTokens = cradle.accessTokenRepository as ReturnType<typeof fakeAccessTokenRepository>
        accountNum = accountService.create('fred@example.com').account_num!
    })

    const records = () => sheet.read().rows.map((row) => row.record)

    function expectRefused(refreshToken: string): void {
        expect(() => service.refresh(refreshToken)).toThrow(UnauthenticatedError)
    }

    describe('create', () => {
        it('12시간 뒤 만료되는 세션을 저장하고 두 토큰을 발급한다', () => {
            const { accessToken } = service.create(accountNum)

            expect(service.findAccount(accessToken)?.account_num).toBe(accountNum)
            expect(records()).toMatchObject([{
                session_num: '1',
                account_num: String(accountNum),
                previous_hash: '',
                rotated_at: '',
                created_at: '2026-12-23T10:00:00+09:00',
                expires_at: '2026-12-23T22:00:00+09:00',
            }])
        })

        it('만료된 세션만 지운다', () => {
            service.create(accountNum)
            current += HOUR
            const second = service.create(accountNum)
            current += 11 * HOUR

            service.create(accountNum)

            expect(records().map((record) => record.session_num)).toEqual(['2', '3'])
            expect(() => service.refresh(second.refreshToken)).not.toThrow()
        })
    })

    it('시트와 AccessToken 저장소에 토큰 원문을 저장하지 않는다', () => {
        const first = service.create(accountNum)
        const second = service.refresh(first.refreshToken)

        const stored = JSON.stringify([records(), [...accessTokens.owners]])
        for (const tokens of [first, second]) {
            for (const value of [tokens.accessToken, ...tokens.refreshToken.split('.')]) {
                expect(stored).not.toContain(value)
            }
        }
    })

    describe('refresh', () => {
        it('두 토큰을 모두 바꾸고 만료 시각은 그대로 둔다', () => {
            const first = service.create(accountNum)
            current += HOUR

            const second = service.refresh(first.refreshToken)

            expect(second.accessToken).not.toBe(first.accessToken)
            expect(second.refreshToken).not.toBe(first.refreshToken)
            expect(service.findAccount(second.accessToken)?.account_num).toBe(accountNum)
            expect(records()).toMatchObject([{
                rotated_at: '2026-12-23T11:00:00+09:00',
                expires_at: '2026-12-23T22:00:00+09:00',
            }])
            expect(() => service.refresh(second.refreshToken)).not.toThrow()
        })

        it('바로 전 토큰은 교체하고 1분이 되기 전까지 쓸 수 있다', () => {
            const first = service.create(accountNum)
            service.refresh(first.refreshToken)
            current += 59 * SECOND

            const retried = service.refresh(first.refreshToken)

            expect(() => service.refresh(retried.refreshToken)).not.toThrow()
        })

        it('바로 전 토큰을 1분이 지나 쓰면 거부하고 세션을 지워 최신 토큰도 못 쓴다', () => {
            const first = service.create(accountNum)
            const second = service.refresh(first.refreshToken)
            current += 60 * SECOND

            expectRefused(first.refreshToken)
            expect(records()).toEqual([])
            expectRefused(second.refreshToken)
        })

        it('두 번 이상 교체된 토큰은 1분 안에 써도 거부하고 세션을 지운다', () => {
            const first = service.create(accountNum)
            const second = service.refresh(first.refreshToken)
            const third = service.refresh(second.refreshToken)

            expectRefused(first.refreshToken)
            expectRefused(third.refreshToken)
        })

        it('12시간이 지나면 계속 갱신했어도 거부한다', () => {
            const first = service.create(accountNum)
            current += 12 * HOUR - SECOND
            const second = service.refresh(first.refreshToken)
            current += SECOND

            expectRefused(second.refreshToken)
        })

        it('계정이 삭제됐으면 거부하고 세션을 지운다', () => {
            const { refreshToken } = service.create(accountNum)
            accountService.softDelete(accountNum)

            expectRefused(refreshToken)
            expect(records()).toEqual([])
        })

        it.each(['', '.', 'wrong', 'wrong.secret'])('없는 토큰(%j)은 거부하고 다른 세션은 그대로 둔다', (refreshToken) => {
            service.create(accountNum)
            const before = records()

            expectRefused(refreshToken)
            expect(records()).toEqual(before)
        })

        it('AccessToken으로는 갱신할 수 없고, RefreshToken으로는 계정을 찾을 수 없다', () => {
            const { accessToken, refreshToken } = service.create(accountNum)

            expectRefused(accessToken)
            expect(service.findAccount(refreshToken)).toBeNull()
        })
    })

    it('계정이 삭제되면 AccessToken으로 찾을 수 없다', () => {
        const { accessToken } = service.create(accountNum)
        accountService.softDelete(accountNum)

        expect(service.findAccount(accessToken)).toBeNull()
    })

    describe('delete', () => {
        it('그 세션의 두 토큰을 모두 못 쓰게 하고 다른 세션은 남긴다', () => {
            const first = service.create(accountNum)
            const second = service.create(accountNum)

            service.delete(first.accessToken)

            expect(service.findAccount(first.accessToken)).toBeNull()
            expectRefused(first.refreshToken)
            expect(service.findAccount(second.accessToken)).not.toBeNull()
            expect(() => service.refresh(second.refreshToken)).not.toThrow()
        })

        it('없는 토큰이면 아무것도 하지 않는다', () => {
            service.create(accountNum)

            service.delete('wrong')

            expect(records()).toHaveLength(1)
        })
    })

    it('세션 시트를 읽고 쓰는 일은 모두 잠금 안에서 한다', () => {
        const calls = watchLock(sheet, lock)

        const first = service.create(accountNum)
        const second = service.refresh(first.refreshToken)
        service.delete(second.accessToken)

        expect(new Set(calls.map((call) => call.method))).toEqual(new Set(['read', 'insert', 'update', 'delete']))
        expect(calls.filter((call) => !call.locked)).toEqual([])
    })
})

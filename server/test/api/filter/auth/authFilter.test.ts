import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authFilter } from '../../../../src/api/filter/auth/authFilter.ts'
import type { ApiResponse, RequestContext } from '../../../../src/api/types.ts'
import { UnauthenticatedError } from '../../../../src/common/errors.ts'
import { container } from '../../../../src/config/container.ts'
import type { TokenResult } from '../../../../src/domain/auth/dto/authDto.ts'
import { createAccount, registerFakes } from '../../../support/fakes.ts'

describe('authFilter', () => {
    const next = vi.fn((): ApiResponse => ({ status: 200, data: 'ok' }))
    let context: RequestContext
    let tokens: TokenResult
    let accountId: number

    beforeEach(() => {
        next.mockClear()
        const { cradle } = registerFakes(container)
        accountId = createAccount(cradle, 'fred@example.com').account_id
        tokens = cradle.sessionService.create(accountId)
        context = { account: null }
    })

    const run = (token?: unknown) =>
        authFilter({ method: 'GET', url: '/items', token: token as string | undefined }, context, next)

    function expectBlocked(token?: unknown): void {
        expect(() => run(token)).toThrow(UnauthenticatedError)
        expect(next).not.toHaveBeenCalled()
        expect(context.account).toBeNull()
    }

    it('AccessToken의 계정을 context에 담고 다음으로 넘긴다', () => {
        expect(run(tokens.accessToken)).toEqual({ status: 200, data: 'ok' })
        expect(context.account?.account_id).toBe(accountId)
    })

    it.each([undefined, null, '', 'wrong', 1, { a: 1 }])('토큰이 없거나 틀리면 막는다 (%j)', (token) => {
        expectBlocked(token)
    })

    it('RefreshToken으로는 통과할 수 없다', () => {
        expectBlocked(tokens.refreshToken)
    })

    it('로그아웃한 토큰은 막는다', () => {
        container.cradle.sessionService.delete(tokens.accessToken)

        expectBlocked(tokens.accessToken)
    })

    it('삭제된 계정의 토큰은 막는다', () => {
        container.cradle.accountService.softDelete(accountId)

        expectBlocked(tokens.accessToken)
    })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { filterConfig } from '../../src/config/filterConfig.ts'
import { runFilterChain } from '../../src/api/filter/filterChain.ts'
import type { ApiRequest, Handler } from '../../src/api/types.ts'
import { routes } from '../../src/api/route/index.ts'
import { container, type Cradle } from '../../src/config/container.ts'
import { IdToken } from '../../src/domain/auth/entity/idToken.ts'
import type { TokenResult } from '../../src/domain/auth/dto/authDto.ts'
import { SystemSetting } from '../../src/domain/setting/entity/systemSetting.ts'
import { serverApi } from '../../src/main.ts'
import { createAccount, registerFakes, savedLogs, type fakeGoogleOAuth } from '../support/fakes.ts'

describe('filterConfig', () => {
    it('라우트만 등록한 API는 로그인하지 않으면 401이고 controller를 실행하지 않는다', () => {
        const controller = vi.fn<Handler>()
        const config = { ...filterConfig, routes: { 'GET /items': controller } }

        expect(runFilterChain({ method: 'GET', url: '/items' }, config)).toEqual({
            status: 401,
            data: { code: 'UNAUTHENTICATED', message: '다시 로그인해 주세요' },
        })
        expect(controller).not.toHaveBeenCalled()
    })

    it('로그인 없이 열어 둔 API는 모두 라우트에 있다', () => {
        for (const route of filterConfig.anonymousRoutes) {
            expect(filterConfig.routes[route], route).toBeDefined()
        }
    })

    describe('시트에 저장되는 로그', () => {
        afterEach(() => {
            delete routes['GET /test']
            vi.restoreAllMocks()
        })

        /** 관리자와 일반 사용자를 두고 로그를 남기는 요청을 모두 보낸다. 응답의 status를 반환한다. */
        function runRequests(prepare: (cradle: Cradle) => void = () => {}): number[] {
            for (const method of ['log', 'info', 'warn', 'error'] as const) {
                vi.spyOn(console, method).mockImplementation(() => {})
            }
            const { cradle } = registerFakes(container)
            prepare(cradle)
            cradle.settingRepository.update(new SystemSetting({ log_debug: true, log_info: true }))
            createAccount(cradle, 'admin@example.com', 1)
            const { idTokens } = cradle.googleOAuthRepository as ReturnType<typeof fakeGoogleOAuth>
            for (const [code, email] of [['admin', 'admin@example.com'], ['nobody', 'nobody@example.com']]) {
                idTokens.set(code, new IdToken({
                    iss: 'https://accounts.google.com', aud: 'client-id', exp: new Date('2026-12-31T00:00:00Z').getTime() / 1000,
                    sub: `google-sub-${code}`, email, email_verified: true,
                }))
            }
            routes['GET /test'] = () => { throw new Error('secret@example.com secret-sheet-id') }

            const statuses: number[] = []
            const send = (method: ApiRequest['method'], url: string, token?: string, data?: unknown, params?: Record<string, string>) => {
                const response = serverApi({ method, url, token, data, params })
                statuses.push(response.status)
                return response.data
            }
            send('POST', '/auth/login', undefined, { code: 'nobody' })
            const { accessToken } = send('POST', '/auth/login', undefined, { code: 'admin' }) as TokenResult
            const profile = { name: '비밀이름', email: 'jane@example.com', corporation: '비밀법인', team: '비밀팀', part: '비밀파트' }
            const { account_id } = send('POST', '/admin/users', accessToken, { ...profile, role_id: 3 }) as { account_id: number }
            send('PUT', '/admin/users', accessToken, { ...profile, account_id, name: '바뀐이름', email: 'john@example.com' })
            send('PUT', '/admin/users/status', accessToken, { account_id, status: 'BLOCKED' })
            send('PUT', '/admin/users/role', accessToken, { account_id, role_id: 2 })
            send('DELETE', '/admin/users', accessToken, undefined, { account_id: String(account_id) })
            send('GET', '/test', accessToken)
            send('POST', '/auth/logout', accessToken)
            return statuses
        }

        it('각 요청의 로그를 남기고, 메일·성명·토큰·sub·바뀐 값·요청한 관리자는 적지 않는다', () => {
            expect(runRequests()).toEqual([403, 200, 200, 200, 200, 200, 200, 500, 200])

            expect(savedLogs(container.cradle).filter(([level]) => level !== 'DEBUG')).toEqual([
                ['WARN', '로그인 거부: 등록되지 않은 계정'],
                ['INFO', '로그인'],
                ['INFO', '사용자 등록: 계정 2번'],
                ['INFO', '사용자 수정: 계정 2번, 성명, 메일'],
                ['INFO', '상태 변경: 계정 2번, 활성 → 차단'],
                ['INFO', '권한 변경: 계정 2번, 일반 → C레벨'],
                ['INFO', '사용자 삭제: 계정 2번'],
                ['ERROR', '예상하지 못한 오류(Error). 자세한 내용은 GAS 실행 기록에 있습니다'],
                ['INFO', '로그아웃'],
            ])
            const saved = JSON.stringify(container.cradle.logSheet.read())
            for (const secret of ['@', 'example.com', '비밀', '바뀐이름', '홍길동', 'random', 'hash:', 'google-sub', 'secret', '계정 1번']) {
                expect(saved, secret).not.toContain(secret)
            }
        })

        it('로그를 저장하지 못해도 응답과 저장 결과가 같다', () => {
            const expected = runRequests()
            const stored = () => [container.cradle.accountSheet.read(), container.cradle.employeeSheet.read(), container.cradle.sessionSheet.read()]
            const before = stored()
            vi.restoreAllMocks()

            const statuses = runRequests(({ logSheet }) => {
                for (const method of ['readColumns', 'append'] as const) {
                    vi.spyOn(logSheet, method).mockImplementation(() => { throw new Error('탭 없음') })
                }
            })

            expect(statuses).toEqual(expected)
            expect(stored()).toEqual(before)
            expect(container.cradle.logSheet.read().rows).toEqual([])
        })
    })
})

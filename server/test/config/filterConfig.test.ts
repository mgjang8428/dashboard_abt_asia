import { describe, expect, it, vi } from 'vitest'
import { filterConfig } from '../../src/config/filterConfig.ts'
import { runFilterChain } from '../../src/api/filter/filterChain.ts'
import type { Handler } from '../../src/api/types.ts'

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
})

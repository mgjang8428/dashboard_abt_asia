import { describe, expect, it, vi } from 'vitest'
import type { AccountResult } from '../../../src/domain/account/dto/accountDto.ts'
import { ForbiddenError } from '../../../src/common/errors.ts'
import { runFilterChain, type FilterConfig } from '../../../src/api/filter/filterChain.ts'
import type { ApiRequest, Filter, Handler } from '../../../src/api/types.ts'

const request: ApiRequest = { method: 'GET', url: '/items' }
const ok: Handler = () => ({ status: 200, data: 'ok' })

function createConfig(config: Partial<FilterConfig>): FilterConfig {
    return { commonFilters: [], secureFilters: [], anonymousRoutes: [], routes: {}, ...config }
}

/** 앞단과 뒷단에서 이름을 남기는 필터. */
function recordFilter(name: string, calls: string[]): Filter {
    return (_request, _context, next) => {
        calls.push(`${name} 앞`)
        const response = next()
        calls.push(`${name} 뒤`)
        return response
    }
}

describe('runFilterChain', () => {
    it('필터를 순서대로 실행하고 응답은 역순으로 거친다', () => {
        const calls: string[] = []
        const config = createConfig({
            commonFilters: [recordFilter('공통1', calls), recordFilter('공통2', calls)],
            secureFilters: [recordFilter('secure', calls)],
            routes: {
                'GET /items': () => {
                    calls.push('controller')
                    return { status: 200, data: null }
                },
            },
        })

        runFilterChain(request, config)

        expect(calls).toEqual([
            '공통1 앞', '공통2 앞', 'secure 앞', 'controller', 'secure 뒤', '공통2 뒤', '공통1 뒤',
        ])
    })

    it('anonymous API에는 secure 필터를 적용하지 않는다', () => {
        const secureFilter = vi.fn<Filter>()
        const config = createConfig({ secureFilters: [secureFilter], anonymousRoutes: ['GET /items'], routes: { 'GET /items': ok } })

        expect(runFilterChain(request, config)).toEqual({ status: 200, data: 'ok' })
        expect(secureFilter).not.toHaveBeenCalled()
    })

    it('성공하거나 에러가 나거나 응답이 정해진 뒤 onFinish를 한 번 부른다', () => {
        const onFinish = vi.fn()
        const routes = { 'GET /items': () => { throw new ForbiddenError('막힘') } }

        expect(runFilterChain(request, createConfig({ onFinish, routes })).status).toBe(403)
        expect(runFilterChain(request, createConfig({ onFinish, routes: { 'GET /items': ok } })).status).toBe(200)
        expect(onFinish.mock.calls).toEqual([[request], [request]])
    })

    it('필터가 next를 부르지 않으면 controller를 실행하지 않는다', () => {
        const controller = vi.fn(ok)
        const config = createConfig({
            secureFilters: [() => ({ status: 401, data: null })],
            routes: { 'GET /items': controller },
        })

        expect(runFilterChain(request, config).status).toBe(401)
        expect(controller).not.toHaveBeenCalled()
    })

    it('anonymous 목록에 잘못 적은 API는 열리지 않는다', () => {
        const config = createConfig({
            secureFilters: [() => ({ status: 401, data: null })],
            anonymousRoutes: ['GET /item'],
            routes: { 'GET /items': ok },
        })

        expect(runFilterChain(request, config).status).toBe(401)
    })

    it('같은 경로라도 메서드가 다르면 다른 API라, anonymous로 열리지 않는다', () => {
        const config = createConfig({
            secureFilters: [() => ({ status: 401, data: null })],
            anonymousRoutes: ['GET /items'],
            routes: { 'GET /items': ok, 'POST /items': ok },
        })

        expect(runFilterChain(request, config).status).toBe(200)
        expect(runFilterChain({ method: 'POST', url: '/items' }, config).status).toBe(401)
        expect(runFilterChain({ method: 'DELETE', url: '/items' }, config).status).toBe(404)
    })

    it.each(['필터', 'controller'])('%s에서 난 에러를 에러 응답으로 바꾼다', (place) => {
        const fail = () => {
            throw new ForbiddenError('안 됩니다')
        }
        const config = createConfig({
            commonFilters: place === '필터' ? [fail] : [],
            routes: { 'GET /items': place === 'controller' ? fail : ok },
        })

        expect(runFilterChain(request, config)).toEqual({
            status: 403,
            data: { code: 'FORBIDDEN', message: '안 됩니다' },
        })
    })

    it('없는 라우트는 404이고 공통 필터는 실행된다', () => {
        const calls: string[] = []
        const config = createConfig({ commonFilters: [recordFilter('공통', calls)] })

        expect(runFilterChain(request, config)).toEqual({
            status: 404,
            data: { code: 'NOT_FOUND', message: '없는 API입니다: GET /items' },
        })
        expect(calls).toEqual(['공통 앞', '공통 뒤'])
    })

    it('필터가 context에 담은 계정을 controller가 받고, 다음 요청에는 남지 않는다', () => {
        const account: AccountResult = {
            account_id: 1, employee_id: 1, email: 'a@example.com', sub: '', status: 'ACTIVE', role_id: 3, is_admin: false, created_at: '', updated_at: '', deleted_at: '',
        }
        const received: unknown[] = []
        const read: Handler = (_request, context) => {
            received.push(context.account)
            return { status: 200, data: null }
        }
        const config = createConfig({
            secureFilters: [(_request, context, next) => {
                context.account = account
                return next()
            }],
            anonymousRoutes: ['GET /public'],
            routes: { 'GET /public': read, 'GET /items': read },
        })

        runFilterChain(request, config)
        runFilterChain({ method: 'GET', url: '/public' }, config)

        expect(received).toEqual([account, null])
    })

    it.each([
        ['controller의 403', { 'GET /items': () => { throw new ForbiddenError('막힘') } }, 403],
        ['없는 라우트', {}, 404],
        ['예상하지 못한 에러', { 'GET /items': () => { throw new Error('버그') } }, 500],
    ])('공통 필터는 에러를 바꾼 최종 응답을 받고, 에러는 한 번만 기록한다 (%s)', (_name, routes, status) => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        const received: number[] = []
        const config = createConfig({
            commonFilters: [(_request, _context, next) => {
                const response = next()
                received.push(response.status)
                return response
            }],
            routes: routes as FilterConfig['routes'],
        })

        expect(runFilterChain(request, config).status).toBe(status)
        expect(received).toEqual([status])
        expect(error).toHaveBeenCalledTimes(status === 500 ? 1 : 0)
        error.mockRestore()
    })

    it('공통 필터가 next 뒤에 낸 에러도 에러 응답으로 바꾼다', () => {
        const config = createConfig({
            commonFilters: [(_request, _context, next) => {
                next()
                throw new ForbiddenError('뒤에서 막힘')
            }],
            routes: { 'GET /items': ok },
        })

        expect(runFilterChain(request, config)).toEqual({ status: 403, data: { code: 'FORBIDDEN', message: '뒤에서 막힘' } })
    })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../../src/api/route/index.ts'
import type { ApiRequest, ApiResponse, Handler } from '../../../../src/api/types.ts'
import { container } from '../../../../src/config/container.ts'
import { anonymousRoutes, openRoutes } from '../../../../src/config/securityConfig.ts'
import { serverApi } from '../../../../src/main.ts'
import { registerFakes, savedLogs } from '../../../support/fakes.ts'

describe('adminFilter', () => {
    const controller = vi.fn<Handler>(() => ({ status: 200, data: 'ok' }))

    beforeEach(() => {
        controller.mockClear()
        registerFakes(container)
        routes['GET /admin/test'] = controller
        routes['GET /test'] = controller
        openRoutes.push('GET /test')
    })

    afterEach(() => {
        delete routes['GET /admin/test']
        delete routes['GET /test']
        openRoutes.splice(openRoutes.indexOf('GET /test'), 1)
    })

    function login(roleId: number): string {
        const { accountService, employeeService, sessionService } = container.cradle
        const { employee_id } = employeeService.create({
            employee_no: '', name: '프레드', corporation: '', team: '', part: '', joined_on: '',
            english_nickname: '', position: '', job: '', category: '',
        })
        const account = accountService.create({ employee_id, email: 'fred@example.com', role_id: roleId })
        return sessionService.create(account.account_id).accessToken
    }

    const call = (url: unknown, token?: string): ApiResponse =>
        serverApi({ method: 'GET', url, token } as ApiRequest)

    it('관리자는 관리자 API를 쓸 수 있다', () => {
        expect(call('/admin/test', login(1))).toEqual({ status: 200, data: 'ok' })
    })

    it.each([2, 3, 4, 0, 11])('관리자가 아니면 403이고 controller를 실행하지 않는다 (권한 %i)', (roleId) => {
        expect(call('/admin/test', login(roleId))).toEqual({
            status: 403,
            data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' },
        })
        expect(controller).not.toHaveBeenCalled()
    })

    it('로그인하지 않으면 401이고 controller를 실행하지 않는다', () => {
        expect(call('/admin/test').status).toBe(401)
        expect(controller).not.toHaveBeenCalled()
    })

    it('url을 문자열이 아닌 값으로 보내도 막는다', () => {
        expect(call(['/admin/test'], login(3)).status).toBe(403)
        expect(controller).not.toHaveBeenCalled()
    })

    it('관리자 API가 아니면 관리자가 아니어도 쓸 수 있다', () => {
        expect(call('/test', login(3)).status).toBe(200)
    })

    it('관리자 API는 로그인 없이 쓸 수 있는 목록에 없다', () => {
        expect(anonymousRoutes.filter((route) => route.includes(' /admin/'))).toEqual([])
    })

    it('관리자가 아닌 호출은 WARN으로, 로그인하지 않은 호출은 남기지 않는다', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

        call('/admin/test')
        expect(savedLogs(container.cradle)).toEqual([])

        call('/admin/test', login(3))
        expect(savedLogs(container.cradle)).toEqual([['WARN', '관리자 API 접근 거부']])
        warn.mockRestore()
    })
})

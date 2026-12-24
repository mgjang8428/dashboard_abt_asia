import { beforeEach, describe, expect, it } from 'vitest'
import { container } from '../../../src/config/container.ts'
import { serverApi } from '../../../src/main.ts'
import { registerFakes } from '../../support/fakes.ts'

describe('meController', () => {
    let employeeId: number
    let token: string

    beforeEach(() => {
        const { accountService, sessionService } = registerFakes(container).cradle
        createEmployee('제인')
        employeeId = createEmployee('프레드')
        const { account_id } = accountService.create({ employee_id: employeeId, email: 'fred@example.com', role_id: 4 })
        token = sessionService.create(account_id).accessToken
    })

    function createEmployee(name: string): number {
        return container.cradle.employeeService.create({
            employee_no: `26-${name}`,
            name,
            corporation: '법인',
            team: '팀',
            part: '파트',
            joined_on: '2026-01-02',
        }).employee_id
    }

    it('메일과 화면에 필요한 직원 정보만 돌려준다', () => {
        // 번호, sub, 사번 등 다른 값이 섞이면 실패한다
        expect(serverApi({ method: 'GET', url: '/me', token })).toEqual({
            status: 200,
            data: {
                email: 'fred@example.com',
                is_admin: false,
                employee: { name: '프레드', corporation: '법인', team: '팀', part: '파트' },
            },
        })
    })

    it('직원이 삭제됐으면 employee가 null이다', () => {
        container.cradle.employeeService.softDelete(employeeId)

        expect(serverApi({ method: 'GET', url: '/me', token }))
            .toEqual({ status: 200, data: { email: 'fred@example.com', is_admin: false, employee: null } })
    })

    it('관리자면 is_admin이 true다', () => {
        const { accountService, sessionService } = container.cradle
        const admin = accountService.create({ employee_id: createEmployee('관리자'), email: 'admin@example.com', role_id: 1 })

        expect(serverApi({ method: 'GET', url: '/me', token: sessionService.create(admin.account_id).accessToken }))
            .toMatchObject({ status: 200, data: { email: 'admin@example.com', is_admin: true } })
    })

    it('로그인하지 않으면 401이다', () => {
        expect(serverApi({ method: 'GET', url: '/me' }).status).toBe(401)
    })
})

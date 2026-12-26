import { beforeEach, describe, expect, it } from 'vitest'
import { container } from '../../../src/config/container.ts'
import { serverApi } from '../../../src/main.ts'
import { deleteRole, registerFakes } from '../../support/fakes.ts'

describe('meController', () => {
    let employeeId: number
    let token: string

    beforeEach(() => {
        const { accountService, sessionService } = registerFakes(container).cradle
        createEmployee('제인')
        employeeId = createEmployee('프레드')
        const { account_id } = accountService.create({ employee_id: employeeId, email: 'fred@example.com', role_id: 3 })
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
            english_nickname: '닉네임',
            position: '직책',
            job: '직무',
            category: '구분',
        }).employee_id
    }

    it('메일과 화면에 필요한 직원 정보만 돌려준다', () => {
        // 번호, sub, 사번 등 다른 값이 섞이면 실패한다
        expect(serverApi({ method: 'GET', url: '/me', token })).toEqual({
            status: 200,
            data: {
                email: 'fred@example.com',
                is_admin: false,
                role_name: '일반',
                employee: { name: '프레드', corporation: '법인', team: '팀', part: '파트' },
                menus: ['recruit'],
            },
        })
    })

    it('직원이 삭제됐으면 employee가 null이다', () => {
        container.cradle.employeeService.softDelete(employeeId)

        expect(serverApi({ method: 'GET', url: '/me', token }))
            .toEqual({ status: 200, data: { email: 'fred@example.com', is_admin: false, role_name: '일반', employee: null, menus: ['recruit'] } })
    })

    it('관리자면 is_admin이 true다', () => {
        const { accountService, sessionService } = container.cradle
        const admin = accountService.create({ employee_id: createEmployee('관리자'), email: 'admin@example.com', role_id: 1 })

        expect(serverApi({ method: 'GET', url: '/me', token: sessionService.create(admin.account_id).accessToken }))
            .toMatchObject({ status: 200, data: { email: 'admin@example.com', is_admin: true, role_name: '관리자' } })
    })

    it('권한 탭에 없는 권한이면 role_name이 null이다', () => {
        deleteRole(container.cradle, 3)

        expect(serverApi({ method: 'GET', url: '/me', token })).toMatchObject({ status: 200, data: { role_name: null } })
    })

    it('로그인하지 않으면 401이다', () => {
        expect(serverApi({ method: 'GET', url: '/me' }).status).toBe(401)
    })
})

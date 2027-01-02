import { beforeEach, describe, expect, it } from 'vitest'
import { container } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { insertEmployee, registerFakes } from '../../../support/fakes.ts'

const URL = '/admin/dashboard/metrics'

describe('GET /admin/dashboard/metrics', () => {
    let admin: string

    beforeEach(() => {
        registerFakes(container)
        admin = login(1)
    })

    function login(roleId: number): string {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return sessionService.create(account_id).accessToken
    }

    const get = (token?: string) => serverApi({ method: 'GET', url: URL, token })

    it('200과 지표 네 개의 코드와 이름을 순서대로 돌려준다', () => {
        expect(get(admin)).toEqual({
            status: 200,
            data: {
                metrics: [
                    { metric_id: 'headcount_total', name: '총 인원' },
                    { metric_id: 'headcount_by_company', name: '법인별 인원' },
                    { metric_id: 'hires', name: '입사' },
                    { metric_id: 'leavers', name: '퇴사' },
                ],
            },
        })
    })

    it('로그인하지 않으면 401이다', () => {
        for (const token of [undefined, '없는 토큰']) {
            expect(get(token).status).toBe(401)
        }
    })

    it.each([2, 3])('권한 %i은 대시보드 메뉴가 켜져 있어도 403이다', (roleId) => {
        const data = { role_id: roleId, menu: 'dashboard', enabled: true }
        expect(serverApi({ method: 'PUT', url: '/admin/menu-access', token: admin, data }).status).toBe(200)

        expect(get(login(roleId))).toEqual({ status: 403, data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' } })
    })
})

import { beforeEach, describe, expect, it } from 'vitest'
import { container } from '../../../src/config/container.ts'
import { serverApi } from '../../../src/main.ts'
import { insertEmployee, registerFakes } from '../../support/fakes.ts'

const URL = '/dashboard/widgets'
const NO_MENU = { status: 403, data: { code: 'FORBIDDEN', message: '이 메뉴를 볼 권한이 없습니다' } }

describe('GET /dashboard/widgets', () => {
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

    const create = (title: string, metric_id: string | null = null) =>
        serverApi({ method: 'POST', url: '/admin/dashboard/widgets', token: admin, data: { title, metric_id } }).data

    const setMenu = (role_id: number, enabled: boolean) => expect(serverApi({
        method: 'PUT', url: '/admin/menu-access', token: admin, data: { role_id, menu: 'dashboard', enabled },
    }).status).toBe(200)

    it('칸이 없으면 빈 목록이다', () => {
        expect(get(admin)).toEqual({ status: 200, data: { widgets: [] } })
    })

    it('추가한 순서대로 번호, 제목, 수정시각, 지표만 돌려준다', () => {
        const first = create('첫째')
        const second = create('둘째')

        expect(get(admin)).toEqual({ status: 200, data: { widgets: [first, second] } })
        expect(Object.keys(first as object)).toEqual(['widget_id', 'title', 'updated_at', 'metric_id', 'metric'])
    })

    it('로그인하지 않으면 401이다', () => {
        create('비밀제목')

        for (const token of [undefined, '없는 토큰']) {
            const response = get(token)
            expect(response.status).toBe(401)
            expect(JSON.stringify(response)).not.toContain('비밀제목')
        }
    })

    it.each([2, 3])('권한 %i은 대시보드 메뉴가 꺼져 있으면 403이고 제목이 없다. 켜면 200이다', (roleId) => {
        const token = login(roleId)
        const widget = create('비밀제목', 'headcount_by_company')
        expect(widget).toMatchObject({ metric: { total: 100 } })

        // 처음에는 꺼져 있다
        expect(get(token)).toEqual(NO_MENU)
        setMenu(roleId, true)
        expect(get(token)).toEqual({ status: 200, data: { widgets: [widget] } })
        setMenu(roleId, false)
        expect(get(token)).toEqual(NO_MENU)
    })

    it('관리자는 메뉴 설정과 상관없이 200이다', () => {
        setMenu(2, false)
        setMenu(3, false)

        expect(get(admin).status).toBe(200)
    })
})

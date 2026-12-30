import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardResponse } from '../../../../src/api/dto/postingDto.ts'
import { createMenuFilter } from '../../../../src/api/filter/auth/menuFilter.ts'
import { routes } from '../../../../src/api/route/index.ts'
import type { ApiRequest, Handler, RequestContext } from '../../../../src/api/types.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import { anonymousRoutes, menuRoutes, openRoutes } from '../../../../src/config/securityConfig.ts'
import { serverApi } from '../../../../src/main.ts'
import { MENUS } from '../../../../src/domain/setting/entity/menuAccess.ts'
import { insertApplicant, insertEmployee, insertInvitation, insertPosting, takeLogs } from '../../../support/fakes.ts'
import { registerFakesWithProperties } from '../../../support/properties.ts'

const NO_MENU = { status: 403, data: { code: 'FORBIDDEN', message: '이 메뉴를 볼 권한이 없습니다' } }
const ADMIN_ONLY = { status: 403, data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' } }
const SALARY = '연봉-9999만원'
const RECRUIT_URLS = ['/postings', '/postings/board', '/postings/boards', '/postings/body']
const BOTH_ON = {
    SYS_SET_MENU_RECRUIT_2: 'on', SYS_SET_MENU_RECRUIT_3: 'on', SYS_SET_MENU_DASHBOARD_2: 'on', SYS_SET_MENU_DASHBOARD_3: 'on',
}

describe('menuFilter', () => {
    let cradle: Cradle
    let properties: ReturnType<typeof registerFakesWithProperties>['properties']
    const originals = { ...routes }
    /** 채용 공고 API의 controller. 원래 일을 그대로 하면서 불렸는지 본다. */
    const spies = new Map<string, ReturnType<typeof vi.fn<Handler>>>()

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        ({ cradle, properties } = registerFakesWithProperties())
        insertPosting(cradle, { posting_id: 'P-1', title: '비밀공고', status: '진행', body_html: '<p>비밀본문</p>' })
        insertPosting(cradle, { posting_id: 'P-2', title: '둘째공고', status: '진행' })
        for (const [applicant_id, posting_id] of [['1', 'P-1'], ['2', 'P-2']]) {
            insertApplicant(cradle, { applicant_id, posting_id, name: '비밀지원자', stage: '서류접수', desired_salary: SALARY })
        }
        for (const url of RECRUIT_URLS) {
            const spy = vi.fn<Handler>(originals[`GET ${url}`]!)
            spies.set(url, spy)
            routes[`GET ${url}`] = spy
        }
    })

    afterEach(() => {
        Object.keys(routes).filter((route) => !(route in originals)).forEach((route) => delete routes[route])
        Object.assign(routes, originals)
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    function login(roleId: number, invitedTo: string[] = []): { account_id: number, token: string } {
        const employeeId = insertEmployee(cradle)
        invitedTo.forEach((postingId) => insertInvitation(cradle, postingId, employeeId))
        const { account_id } = cradle.accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return { account_id, token: cradle.sessionService.create(account_id).accessToken }
    }

    const token = (roleId: number, invitedTo: string[] = []) => login(roleId, invitedTo).token

    const get = (url: string, accessToken?: string, postingId = 'P-1') =>
        serverApi({ method: 'GET', url, token: accessToken, params: { posting_id: postingId } })

    const statuses = (accessToken?: string) => RECRUIT_URLS.map((url) => get(url, accessToken).status)

    const setMenu = (role_id: number, menu: string, enabled: boolean, accessToken: string) =>
        serverApi({ method: 'PUT', url: '/admin/menu-access', token: accessToken, data: { role_id, menu, enabled } })

    const menusOf = (accessToken: string) => (serverApi({ method: 'GET', url: '/me', token: accessToken }).data as { menus: string[] }).menus

    const calls = () => [...spies.values()].reduce((sum, spy) => sum + spy.mock.calls.length, 0)

    it('일반의 채용 공고를 끄면 일반만 네 API가 403이고 controller를 실행하지 않는다', () => {
        const [admin, cLevel, general] = [token(1), token(2), token(3)]
        expect(setMenu(3, 'recruit', false, admin).status).toBe(200)

        for (const url of RECRUIT_URLS) {
            expect(get(url, general)).toEqual(NO_MENU)
        }
        expect(calls()).toBe(0)
        expect(statuses(admin)).toEqual([200, 200, 200, 200])
        // 초대받지 않은 C레벨의 보드는 원래 403이다
        expect([get('/postings', cLevel).status, get('/postings/body', cLevel).status]).toEqual([200, 200])
        expect(get('/postings/board', cLevel).data).toMatchObject({ message: '지원자를 볼 권한이 없습니다' })
    })

    it('끄면 초대받은 C레벨과 일반도 403이고 정보가 없다. 다시 켜면 초대받은 보드가 200이다', () => {
        const admin = token(1)
        const invited = [token(2, ['P-1']), token(3, ['P-1'])]
        setMenu(2, 'recruit', false, admin)
        setMenu(3, 'recruit', false, admin)

        for (const accessToken of invited) {
            for (const url of RECRUIT_URLS) {
                const response = get(url, accessToken)
                expect(response).toEqual(NO_MENU)
                expect(JSON.stringify(response)).not.toContain('비밀')
            }
        }

        setMenu(2, 'recruit', true, admin)
        setMenu(3, 'recruit', true, admin)
        for (const accessToken of invited) {
            expect(get('/postings/board', accessToken).status).toBe(200)
        }
    })

    it('요청에 관리자라고 적거나 다른 사람의 번호를 넣어도 403이다', () => {
        const general = token(3)
        properties.values.SYS_SET_MENU_RECRUIT_3 = 'off'
        const claims = { role_id: 1, is_admin: true, menus: ['recruit'], employee_id: 1, posting_id: 'P-1' }

        for (const url of RECRUIT_URLS) {
            const request = {
                method: 'GET', url, token: general, params: claims, data: claims, ...claims,
                context: { account: claims }, account: claims,
            } as unknown as ApiRequest
            expect(serverApi(request)).toEqual(NO_MENU)
        }
        expect(calls()).toBe(0)
    })

    it('url이나 method를 배열로 보내도 메뉴 검사를 피하지 못한다', () => {
        const general = token(3)
        properties.values.SYS_SET_MENU_RECRUIT_3 = 'off'

        for (const url of RECRUIT_URLS) {
            for (const request of [{ method: 'GET', url: [url] }, { method: ['GET'], url }]) {
                expect(serverApi({ ...request, token: general, params: { posting_id: 'P-1' } } as unknown as ApiRequest)).toEqual(NO_MENU)
            }
        }
        expect(calls()).toBe(0)
    })

    it.each([[{}], [BOTH_ON], [{ SYS_SET_MENU_RECRUIT_2: 'off', SYS_SET_MENU_RECRUIT_3: 'off' }]])(
        '로그인하지 않으면 메뉴 설정(%j)과 상관없이 401이다', (values) => {
            Object.assign(properties.values, values)
            expect(statuses()).toEqual([401, 401, 401, 401])
            expect(statuses('없는 토큰')).toEqual([401, 401, 401, 401])
        })

    it.each([4, 0, 11])('모르는 권한 %i은 저장된 값과 상관없이 403이고 menus가 비어 있다', (roleId) => {
        Object.assign(properties.values, BOTH_ON, { [`SYS_SET_MENU_RECRUIT_${roleId}`]: 'on', [`SYS_SET_MENU_DASHBOARD_${roleId}`]: 'on' })
        const accessToken = token(roleId, ['P-1'])

        for (const url of RECRUIT_URLS) {
            expect(get(url, accessToken)).toEqual(NO_MENU)
        }
        expect(menusOf(accessToken)).toEqual([])
        expect(calls()).toBe(0)
    })

    it('채용 공고만 끄고 대시보드를 켜면 네 API는 403이고 menus는 대시보드뿐이다', () => {
        Object.assign(properties.values, { SYS_SET_MENU_RECRUIT_3: 'off', SYS_SET_MENU_DASHBOARD_3: 'on' })
        const general = token(3, ['P-1'])

        for (const url of RECRUIT_URLS) {
            expect(get(url, general)).toEqual(NO_MENU)
        }
        expect(menusOf(general)).toEqual(['dashboard'])
        expect(calls()).toBe(0)
    })

    it('두 메뉴를 모두 꺼도 /me와 로그아웃은 200이다', () => {
        Object.assign(properties.values, Object.fromEntries(Object.keys(BOTH_ON).map((name) => [name, 'off'])))

        for (const roleId of [2, 3]) {
            const accessToken = token(roleId)
            expect(menusOf(accessToken)).toEqual([])
            expect(serverApi({ method: 'POST', url: '/auth/logout', token: accessToken }).status).toBe(200)
        }
    })

    it('모든 API는 네 목록 중 정확히 하나에 속하고, 목록의 API는 모두 라우트에 있다', () => {
        const all = Object.keys(originals)
        for (const route of all) {
            const matched = [
                anonymousRoutes.includes(route),
                route.includes(' /admin/'),
                Object.hasOwn(menuRoutes, route),
                openRoutes.includes(route),
            ].filter(Boolean)
            expect(matched, route).toHaveLength(1)
        }
        for (const route of [...anonymousRoutes, ...Object.keys(menuRoutes), ...openRoutes]) {
            expect(all).toContain(route)
        }
        for (const menu of Object.values(menuRoutes)) {
            expect(MENUS).toContain(menu)
        }
    })

    it('어디에도 적지 않은 API는 C레벨과 일반에게 403이고 controller를 실행하지 않는다. 관리자는 쓸 수 있다', () => {
        const controller = vi.fn<Handler>(() => ({ status: 200, data: null }))
        routes['GET /new'] = controller
        Object.assign(properties.values, BOTH_ON)

        expect(serverApi({ method: 'GET', url: '/new', token: token(2) })).toEqual(NO_MENU)
        expect(serverApi({ method: 'GET', url: '/new', token: token(3) })).toEqual(NO_MENU)
        expect(controller).not.toHaveBeenCalled()
        expect(serverApi({ method: 'GET', url: '/new', token: token(1) }).status).toBe(200)
    })

    it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])('목록에서 물려받은 이름 %s은 연결한 API가 아니다', (name) => {
        const context = { account: { is_admin: false, role_id: 3 } } as RequestContext
        const next = vi.fn(() => ({ status: 200, data: null }))
        // 라우트 문자열을 물려받은 이름으로 만들 수는 없으므로, 목록이 물려받은 값을 연결로 보지 않는지 확인한다
        const filter = createMenuFilter(Object.create({ [`GET ${name}`]: 'recruit' }), [])

        expect(() => filter({ method: 'GET', url: name }, context, next)).toThrow('이 메뉴를 볼 권한이 없습니다')
        expect(next).not.toHaveBeenCalled()
        expect(serverApi({ method: 'GET', url: name, token: token(3) }).status).toBe(404)
    })

    it('계정의 권한이나 메뉴를 바꾸면 이미 발급된 토큰도 다음 요청부터 적용된다', () => {
        const admin = login(1)
        const user = login(3)
        expect(get('/postings', user.token).status).toBe(200)

        setMenu(3, 'recruit', false, admin.token)
        expect(get('/postings', user.token)).toEqual(NO_MENU)

        cradle.accountService.changeRole({ account_id: user.account_id, role_id: 2, requester_id: admin.account_id })
        expect(get('/postings', user.token).status).toBe(200)
        expect(menusOf(user.token)).toEqual(['recruit'])

        setMenu(2, 'dashboard', true, admin.token)
        expect(menusOf(user.token)).toEqual(['recruit', 'dashboard'])
    })

    it('거부하면 사람을 알 수 있는 값 없이 WARN을 남긴다', () => {
        const general = token(3)
        properties.values.SYS_SET_MENU_RECRUIT_3 = 'off'
        routes['GET /new'] = () => ({ status: 200, data: null })
        const warn = vi.spyOn(cradle.logger, 'warn')
        takeLogs(cradle)

        get('/postings', general)
        serverApi({ method: 'GET', url: '/new', token: general })

        expect(warn.mock.calls).toEqual([['메뉴 접근 거부: 채용 공고'], ['메뉴 접근 거부: 연결된 메뉴 없음']])
    })

    it.each([[{}], [Object.fromEntries(Object.keys(BOTH_ON).map((name) => [name, 'off']))], [Object.fromEntries(Object.keys(BOTH_ON).map((name) => [name, '깨짐']))]])(
        '저장된 값이 %j여도 관리자의 네 API는 200이고 menus는 둘이다', (values) => {
            Object.assign(properties.values, values)
            const admin = token(1)

            expect(statuses(admin)).toEqual([200, 200, 200, 200])
            expect(menusOf(admin)).toEqual(['recruit', 'dashboard'])
        })

    describe('메뉴를 모두 켜도 열리지 않는 것', () => {
        beforeEach(() => {
            Object.assign(properties.values, BOTH_ON)
        })

        const sheets = () => [cradle.applicantSheet, cradle.stageHistorySheet, cradle.invitationSheet].map((sheet) => sheet.read().rows)

        it.each([2, 3])('권한 %i은 지원자 등록·이동과 초대 API가 403이고 시트가 그대로다', (roleId) => {
            const accessToken = token(roleId, ['P-1'])
            const before = sheets()
            const requests: ApiRequest[] = [
                { method: 'POST', url: '/admin/applicants', data: { posting_id: 'P-1', name: '새 지원자' } },
                { method: 'PUT', url: '/admin/applicants/stage', data: { applicant_id: 1, stage: 'ONBOARDING' } },
                { method: 'POST', url: '/admin/invitations', data: { posting_id: 'P-1', email: 'someone@example.com' } },
                { method: 'GET', url: '/admin/invitations/candidates' },
                { method: 'DELETE', url: '/admin/invitations', params: { invitation_id: '1' } },
            ]

            for (const request of requests) {
                expect(serverApi({ ...request, token: accessToken }), `${request.method} ${request.url}`).toEqual(ADMIN_ONLY)
            }
            expect(sheets()).toEqual(before)
        })

        it('초대받은 일반의 보드에는 연봉 필드와 값이 없다', () => {
            const response = get('/postings/board', token(3, ['P-1']))

            expect(response.status).toBe(200)
            expect((response.data as BoardResponse).applicants).toHaveLength(1)
            expect(JSON.stringify(response)).not.toContain('desired_salary')
            expect(JSON.stringify(response)).not.toContain(SALARY)
        })

        it('초대받은 C레벨은 초대받은 공고에서만 연봉을 받는다', () => {
            const cLevel = token(2, ['P-1'])

            expect((get('/postings/board', cLevel).data as BoardResponse).applicants[0].desired_salary).toBe(SALARY)
            const other = get('/postings/board', cLevel, 'P-2')
            expect(other.status).toBe(403)
            expect(JSON.stringify(other)).not.toContain(SALARY)
        })
    })
})

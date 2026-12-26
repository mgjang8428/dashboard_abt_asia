import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '../../../../src/api/types.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, deleteRole, takeLogs } from '../../../support/fakes.ts'
import { registerFakesWithProperties } from '../../../support/properties.ts'

describe('menuAccessController', () => {
    let cradle: Cradle
    let properties: ReturnType<typeof registerFakesWithProperties>['properties']
    let token: string
    const roles = (cLevel = { recruit: true, dashboard: false }, general = { recruit: true, dashboard: false }) => ({
        status: 200,
        data: { roles: [{ role_id: 2, name: 'C레벨', menus: cLevel }, { role_id: 3, name: '일반', menus: general }] },
    })

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        ({ cradle, properties } = registerFakesWithProperties())
        token = login(1)
    })
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    const login = (roleId: number) => cradle.sessionService.create(createAccount(cradle, `${roleId}@example.com`, roleId).account_id).accessToken
    const send = (method: ApiRequest['method'], data?: unknown) => serverApi({ method, url: '/admin/menu-access', data, token })

    it('저장한 적이 없으면 채용 공고는 켜짐, 대시보드는 꺼짐이고 아무것도 저장하지 않는다', () => {
        expect(send('GET')).toEqual(roles())
        expect(properties.writes).toEqual([])
    })

    it.each(['', 'true', 'ON', 'Off', ' on'])('저장된 값이 %j이면 꺼짐이고 다른 값은 그대로다', (value) => {
        properties.values.SYS_SET_MENU_RECRUIT_3 = value

        expect(send('GET')).toEqual(roles(undefined, { recruit: false, dashboard: false }))
    })

    it('하나를 바꾸면 그 속성만 바뀌고 바뀐 전체를 돌려준다', () => {
        Object.assign(properties.values, { SYS_SET_LOG_DEBUG: 'on', SYS_SET_MENU_RECRUIT_2: '깨짐' })
        const before = { ...properties.values }

        expect(send('PUT', { role_id: 3, menu: 'dashboard', enabled: true }))
            .toEqual(roles({ recruit: false, dashboard: false }, { recruit: true, dashboard: true }))
        expect(properties.values).toEqual({ ...before, SYS_SET_MENU_DASHBOARD_3: 'on' })
        expect(properties.writes).toEqual(['SYS_SET_MENU_DASHBOARD_3'])
    })

    it('같은 값이면 저장과 로그가 없고, 바꾸면 사람을 알 수 있는 값 없이 WARN을 남긴다', () => {
        const warn = vi.spyOn(cradle.logger, 'warn')
        takeLogs(cradle)

        expect(send('PUT', { role_id: 2, menu: 'recruit', enabled: true })).toEqual(roles())
        expect(properties.writes).toEqual([])
        expect(warn).not.toHaveBeenCalled()

        send('PUT', { role_id: 3, menu: 'dashboard', enabled: true })
        send('PUT', { role_id: 2, menu: 'recruit', enabled: false })

        expect(warn.mock.calls).toEqual([['메뉴 접근 변경: 일반, 대시보드 켬'], ['메뉴 접근 변경: C레벨, 채용 공고 끔']])
    })

    it.each([
        [{ role_id: 1, menu: 'recruit', enabled: false }, '메뉴를 바꿀 수 없는 권한입니다'],
        [{ role_id: 4, menu: 'recruit', enabled: false }, '메뉴를 바꿀 수 없는 권한입니다'],
        [{ role_id: 3, menu: 'admin', enabled: false }, '없는 메뉴입니다'],
        [{ role_id: 3, menu: '__proto__', enabled: false }, '없는 메뉴입니다'],
        [{ role_id: 3, menu: 'constructor', enabled: false }, '없는 메뉴입니다'],
        [{ role_id: 3, menu: 'toString', enabled: false }, '없는 메뉴입니다'],
        [{ role_id: '3', menu: 'recruit', enabled: false }, 'role_id이(가) 올바르지 않습니다'],
        [{ role_id: 2.5, menu: 'recruit', enabled: false }, 'role_id이(가) 올바르지 않습니다'],
        [{ role_id: 3, menu: ['recruit'], enabled: false }, 'menu이(가) 올바르지 않습니다'],
        [{ role_id: 3, menu: 'dashboard', enabled: 'true' }, 'enabled이(가) 올바르지 않습니다'],
        [undefined, 'role_id이(가) 올바르지 않습니다'],
    ])('%j은 400이고 저장된 값이 그대로다', (data, message) => {
        expect(send('PUT', data)).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(properties.writes).toEqual([])
    })

    it.each([['C레벨이면', () => login(2), 403], ['일반이면', () => login(3), 403], ['로그인하지 않으면', () => '', 401]])(
        '%s 보거나 바꿀 수 없다', (_name, getToken, status) => {
            token = getToken()

            expect(send('GET').status).toBe(status)
            expect(send('PUT', { role_id: 3, menu: 'dashboard', enabled: true }).status).toBe(status)
            expect(properties.writes).toEqual([])
        })

    it('권한 탭을 읽지 못하면 500이고 저장된 값이 그대로다', () => {
        vi.spyOn(cradle.roleSheet, 'read').mockImplementation(() => { throw new Error('읽기 실패') })

        expect(send('PUT', { role_id: 3, menu: 'dashboard', enabled: true }).status).toBe(500)
        expect(properties.writes).toEqual([])
    })

    it('바꿀 때 권한 탭은 한 번만 읽는다', () => {
        const read = vi.spyOn(cradle.roleSheet, 'read')

        expect(send('PUT', { role_id: 3, menu: 'dashboard', enabled: true }).status).toBe(200)
        expect(read).toHaveBeenCalledTimes(1)
    })

    it('권한 탭에 없는 권한의 이름은 null이다', () => {
        deleteRole(cradle, 3)

        expect(send('GET')).toMatchObject({ data: { roles: [{ name: 'C레벨' }, { role_id: 3, name: null }] } })
    })
})

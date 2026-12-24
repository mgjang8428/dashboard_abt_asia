import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '../../../../src/api/types.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, registerFakes } from '../../../support/fakes.ts'

describe('settingController', () => {
    let cradle: Cradle
    let token: string
    const initial = { log_debug: false, log_info: true }

    beforeEach(() => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        cradle = registerFakes(container).cradle
        token = login(1)
    })
    afterEach(() => vi.restoreAllMocks())

    const login = (roleId: number) => cradle.sessionService.create(createAccount(cradle, `${roleId}@example.com`, roleId).account_id).accessToken
    const send = (method: ApiRequest['method'], data?: unknown) => serverApi({ method, url: '/admin/settings', data, token })

    it('처음 값을 돌려주고, 바꾸면 저장과 기록이 된다', () => {
        const changed = { log_debug: true, log_info: false }
        expect(send('GET')).toEqual({ status: 200, data: initial })
        expect(send('PUT', changed)).toEqual({ status: 200, data: changed })
        expect(send('GET')).toEqual({ status: 200, data: changed })
        expect(cradle.logSheet.read().rows).toMatchObject([{ record: { WARN: '1' } }])
    })

    it.each([undefined, {}, { log_debug: true }, { log_debug: 'true', log_info: true }, { log_debug: true, log_info: null }])('값이 잘못되면(%j) 400이고 바뀌지 않는다', (data) => {
        expect(send('PUT', data).status).toBe(400)
        expect(cradle.settingService.find()).toEqual(initial)
    })

    it.each([['관리자가 아니면', () => login(4), 403], ['로그인하지 않으면', () => '', 401]])('%s 보거나 바꿀 수 없다', (_name, getToken, status) => {
        token = getToken()
        expect(send('GET').status).toBe(status)
        expect(send('PUT', { log_debug: true, log_info: false }).status).toBe(status)
        expect(cradle.settingService.find()).toEqual(initial)
    })
})

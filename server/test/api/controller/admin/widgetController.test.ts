import { beforeEach, describe, expect, it } from 'vitest'
import type { WidgetResponse } from '../../../../src/api/dto/dashboardDto.ts'
import type { ApiRequest } from '../../../../src/api/types.ts'
import { container } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { beforeNextLock, insertEmployee, registerFakes, savedLogs, writeStatus } from '../../../support/fakes.ts'

const URL = '/admin/dashboard/widgets'
const ADMIN_ONLY = { status: 403, data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' } }
const badRequest = (message: string) => ({ status: 400, data: { code: expect.any(String), message } })
const invalid = (name: string) => badRequest(`${name}이(가) 올바르지 않습니다`)

let adminId: number
let admin: string

beforeEach(() => {
    registerFakes(container)
    ;({ account_id: adminId, token: admin } = login(1))
})

function login(roleId: number): { account_id: number, token: string } {
    const { accountService, sessionService } = container.cradle
    const employeeId = insertEmployee(container.cradle)
    const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
    return { account_id, token: sessionService.create(account_id).accessToken }
}

const post = (data: unknown, token: string | undefined = admin) => serverApi({ method: 'POST', url: URL, token, data })
const put = (data: unknown, token: string | undefined = admin) => serverApi({ method: 'PUT', url: URL, token, data })
const del = (params: Record<string, unknown> | undefined, token: string | undefined = admin) =>
    serverApi({ method: 'DELETE', url: URL, token, params: params as Record<string, string> })

const rows = () => container.cradle.widgetSheet.read().rows.map(({ record }) => record)

/** 칸을 하나 만들고 응답을 돌려준다. */
const add = (title = '월별 인원') => post({ title }).data as WidgetResponse
const change = ({ widget_id, updated_at }: WidgetResponse, title: unknown, token?: string) =>
    put({ widget_id, updated_at, title }, token)
const remove = ({ widget_id, updated_at }: WidgetResponse, token?: string) =>
    del({ widget_id: String(widget_id), updated_at }, token)

describe('POST /admin/dashboard/widgets', () => {
    it('200과 번호가 붙은 칸을 돌려주고 한 행을 저장한다', () => {
        const response = post({ title: ' 월별 인원 ' })

        const [row] = rows()
        expect(response).toEqual({ status: 200, data: { widget_id: 1, title: '월별 인원', updated_at: row.등록시각 } })
        expect(rows()).toEqual([
            { 칸_id: '1', 제목: '월별 인원', 등록시각: row.등록시각, 수정시각: row.등록시각, 삭제시각: '' },
        ])
    })

    it('번호가 잘못된 행이 있으면 고칠 행을 알려주며 400이다. 조회, 수정, 삭제는 된다', () => {
        const widget = add()
        container.cradle.widgetSheet.append({ 칸_id: '가', 제목: '잘못된 행', 등록시각: 'at', 수정시각: 'at', 삭제시각: '' })

        expect(post({ title: '새 칸' })).toEqual(badRequest(
            "'대시보드_칸' 탭에 잘못된 값이 있어 저장할 수 없습니다. 시트에서 고친 뒤 다시 시도해 주세요: 3행의 칸_id"))
        expect(rows()).toHaveLength(2)
        expect(serverApi({ method: 'GET', url: '/dashboard/widgets', token: admin }).data).toEqual({ widgets: [widget] })
        const renamed = change(widget, '바꿈')
        expect(renamed.status).toBe(200)
        expect(remove(renamed.data as WidgetResponse)).toEqual({ status: 200, data: null })
    })
})

describe('PUT /admin/dashboard/widgets', () => {
    it('같은 행의 제목과 수정시각만 바꾸고 순서는 그대로다', () => {
        const first = add('첫째')
        add('둘째')
        const [before, other] = rows()

        const response = change(first, '바꿈')

        const [after] = rows()
        expect(response).toEqual({ status: 200, data: { widget_id: 1, title: '바꿈', updated_at: after.수정시각 } })
        expect(after.수정시각).not.toBe(before.수정시각)
        expect(rows()).toEqual([{ ...before, 제목: '바꿈', 수정시각: after.수정시각 }, other])
    })

    it('공백만 다른 제목이면 200이고 시트와 로그가 그대로다', () => {
        const widget = add()
        const before = rows()

        expect(change(widget, '  월별 인원 ')).toEqual({ status: 200, data: widget })
        expect(rows()).toEqual(before)
        expect(savedLogs(container.cradle).filter(([, message]) => message.startsWith('대시보드 칸 수정'))).toEqual([])
    })
})

describe('DELETE /admin/dashboard/widgets', () => {
    it('행은 남기고 삭제시각만 적는다. 조회에서 빠지고 번호를 다시 쓰지 않는다', () => {
        const widget = add()
        const [before] = rows()

        expect(remove(widget)).toEqual({ status: 200, data: null })

        const [after] = rows()
        expect(after).toEqual({ ...before, 삭제시각: after.삭제시각 })
        expect(after.삭제시각).not.toBe('')
        expect(serverApi({ method: 'GET', url: '/dashboard/widgets', token: admin }).data).toEqual({ widgets: [] })
        expect(add().widget_id).toBe(2)
    })
})

describe('400', () => {
    it.each([
        ['', '제목은 필수입니다'],
        ['   ', '제목은 필수입니다'],
        ['가'.repeat(51), '제목은 50자까지 적을 수 있습니다'],
        ['월별\n인원', '제목은 한 줄로 적어야 합니다'],
        ['=1+1', "'='로 시작하는 값은 적을 수 없습니다"],
        [1, 'title이(가) 올바르지 않습니다'],
        [null, 'title이(가) 올바르지 않습니다'],
        [['제목'], 'title이(가) 올바르지 않습니다'],
        [undefined, 'title이(가) 올바르지 않습니다'],
    ])('제목이 %j이면 추가와 수정이 400이고 시트가 그대로다', (title, message) => {
        const widget = add()
        const before = rows()

        expect(post({ title })).toEqual(badRequest(message))
        expect(change(widget, title)).toEqual(badRequest(message))
        expect(rows()).toEqual(before)
    })

    it('50자는 추가와 수정이 된다', () => {
        const widget = add('가'.repeat(50))

        expect(widget.title).toBe('가'.repeat(50))
        expect(change(widget, '나'.repeat(50)).status).toBe(200)
    })

    it('data나 params가 없으면 400이다', () => {
        expect(post(undefined)).toEqual(invalid('title'))
        expect(put(null)).toEqual(invalid('widget_id'))
        expect(del(undefined)).toEqual(invalid('widget_id'))
        expect(rows()).toEqual([])
    })

    it.each([0, -1, 1.5, '1', '가', null, undefined])('수정의 widget_id가 %j이면 400이고 시트가 그대로다', (widget_id) => {
        const { updated_at } = add()
        const before = rows()

        expect(put({ widget_id, updated_at, title: '바꿈' })).toEqual(invalid('widget_id'))
        expect(rows()).toEqual(before)
    })

    it.each(['0', '-1', '1.5', '1e0', ' 1', '가', '', 1, undefined])('삭제의 widget_id가 %j이면 400이고 시트가 그대로다', (widget_id) => {
        const { updated_at } = add()
        const before = rows()

        expect(del({ widget_id, updated_at })).toEqual(invalid('widget_id'))
        expect(rows()).toEqual(before)
    })

    it.each([1, null, undefined])('updated_at이 %j이면 수정과 삭제가 400이고 시트가 그대로다', (updated_at) => {
        add()
        const before = rows()

        expect(put({ widget_id: 1, updated_at, title: '바꿈' })).toEqual(invalid('updated_at'))
        expect(del({ widget_id: '1', updated_at })).toEqual(invalid('updated_at'))
        expect(rows()).toEqual(before)
    })

    it('없는 칸과 삭제된 칸은 "칸이 없습니다"이고 시트가 그대로다', () => {
        const widget = add()
        remove(widget)
        const before = rows()

        for (const target of [widget, { ...widget, widget_id: 99 }]) {
            expect(change(target, '바꿈')).toEqual(badRequest('칸이 없습니다'))
            expect(remove(target)).toEqual(badRequest('칸이 없습니다'))
        }
        expect(rows()).toEqual(before)
    })

    it('updated_at이 시트와 다르면 수정과 삭제가 400이고 시트가 그대로다', () => {
        const widget = add()
        change(widget, '먼저 바꿈')
        const before = rows()
        const conflict = badRequest('다른 사람이 먼저 바꿨습니다. 새로고침해 주세요')

        expect(change(widget, '나중에 바꿈')).toEqual(conflict)
        expect(remove(widget)).toEqual(conflict)
        expect(rows()).toEqual(before)
    })
})

describe('401, 403', () => {
    /** 추가, 수정, 삭제를 차례로 요청한다. */
    const changes = (widget: WidgetResponse, extra: object = {}): ApiRequest[] => [
        { method: 'POST', url: URL, data: { title: '새 칸', ...extra } },
        { method: 'PUT', url: URL, data: { widget_id: widget.widget_id, updated_at: widget.updated_at, title: '바꿈', ...extra } },
        { method: 'DELETE', url: URL, params: { widget_id: String(widget.widget_id), updated_at: widget.updated_at, ...extra } },
    ]

    it('로그인하지 않으면 401이고 시트가 그대로다', () => {
        const widget = add()
        const before = rows()

        for (const request of changes(widget)) {
            expect(serverApi(request).status, request.method).toBe(401)
            expect(serverApi({ ...request, token: '없는 토큰' }).status, request.method).toBe(401)
        }
        expect(rows()).toEqual(before)
    })

    it.each([2, 3])('권한 %i은 메뉴를 모두 켜고 is_admin을 넣어도 403이고 시트가 그대로다', (roleId) => {
        for (const role_id of [2, 3]) {
            for (const menu of ['recruit', 'dashboard']) {
                const data = { role_id, menu, enabled: true }
                expect(serverApi({ method: 'PUT', url: '/admin/menu-access', token: admin, data }).status).toBe(200)
            }
        }
        const { token } = login(roleId)
        const widget = add()
        const before = rows()

        for (const request of [...changes(widget), ...changes(widget, { is_admin: 'true', role_id: '1' })]) {
            expect(serverApi({ ...request, token }), request.method).toEqual(ADMIN_ONLY)
        }
        const claims = { is_admin: true, role_id: 1 }
        for (const request of changes(widget, claims)) {
            expect(serverApi({ ...request, ...claims, token } as ApiRequest), request.method).toEqual(ADMIN_ONLY)
        }
        expect(rows()).toEqual(before)
    })

    it.each([
        ['차단되면', () => writeStatus(container.cradle, adminId, '차단')],
        ['권한을 잃으면', () => container.cradle.accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' })],
    ])('잠금을 기다리는 동안 %s 추가, 수정, 삭제가 403이고 시트가 그대로다', (_, lose) => {
        const widget = add()
        const before = rows()

        for (const request of changes(widget)) {
            beforeNextLock(container.cradle.lock, lose)
            expect(serverApi({ ...request, token: admin }), request.method).toEqual(ADMIN_ONLY)
            // 다음 요청도 잠금 전의 확인은 통과하게 되돌린다
            writeStatus(container.cradle, adminId, '활성')
            container.cradle.accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '1' })
        }
        expect(rows()).toEqual(before)
    })
})

describe('로그', () => {
    it('추가, 수정, 삭제 로그에 번호만 있고 제목이 없다', () => {
        const widget = add('비밀제목')
        const renamed = change(widget, '비밀새제목').data as WidgetResponse
        remove(renamed)

        const logs = savedLogs(container.cradle)
        expect(logs.filter(([, message]) => message.startsWith('대시보드 칸'))).toEqual([
            ['INFO', '대시보드 칸 추가: 칸 1번'],
            ['INFO', '대시보드 칸 수정: 칸 1번'],
            ['INFO', '대시보드 칸 삭제: 칸 1번'],
        ])
        expect(JSON.stringify(logs)).not.toContain('비밀')
    })
})

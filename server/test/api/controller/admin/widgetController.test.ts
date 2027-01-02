import { beforeEach, describe, expect, it } from 'vitest'
import type { WidgetListResponse, WidgetResponse } from '../../../../src/api/dto/dashboardDto.ts'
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
const add = (title = '월별 인원', metric_id: string | null = null) => post({ title, metric_id }).data as WidgetResponse
const change = ({ widget_id, updated_at }: WidgetResponse, title: unknown, metric_id: unknown = null) =>
    put({ widget_id, updated_at, title, metric_id })
const remove = ({ widget_id, updated_at }: WidgetResponse, token?: string) =>
    del({ widget_id: String(widget_id), updated_at }, token)

describe('POST /admin/dashboard/widgets', () => {
    it('200과 번호가 붙은 칸을 돌려주고 한 행을 저장한다', () => {
        const response = post({ title: ' 월별 인원 ', metric_id: null })

        const [row] = rows()
        expect(response).toEqual({
            status: 200,
            data: { widget_id: 1, title: '월별 인원', updated_at: row.등록시각, metric_id: null, metric: null },
        })
        expect(rows()).toEqual([
            { 칸_id: '1', 제목: '월별 인원', 등록시각: row.등록시각, 수정시각: row.등록시각, 삭제시각: '', 지표: '' },
        ])
    })

    it('번호가 잘못된 행이 있으면 고칠 행을 알려주며 400이다. 조회, 수정, 삭제는 된다', () => {
        const widget = add()
        container.cradle.widgetSheet.append({ 칸_id: '가', 제목: '잘못된 행', 등록시각: 'at', 수정시각: 'at', 삭제시각: '', 지표: '' })

        expect(post({ title: '새 칸', metric_id: null })).toEqual(badRequest(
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
        expect(response).toEqual({
            status: 200,
            data: { widget_id: 1, title: '바꿈', updated_at: after.수정시각, metric_id: null, metric: null },
        })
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

describe('지표', () => {
    const NO_METRIC = badRequest('없는 지표입니다. 다시 골라 주세요')
    const list = () => (serverApi({ method: 'GET', url: '/dashboard/widgets', token: admin }).data as WidgetListResponse).widgets

    it('고른 지표를 저장하고, 추가 응답과 다시 조회한 응답에 같은 숫자가 있다', () => {
        const widget = add('이달의 입사', 'hires')

        expect(rows()[0].지표).toBe('hires')
        expect(widget.metric_id).toBe('hires')
        expect(widget.metric).toEqual({
            name: '입사', unit: '명', display: 'BY_CATEGORY', base_month: '2026-11', is_sample: true, total: 5,
            rows: expect.arrayContaining([{ category: '에이비티아시아', value: 3 }]),
        })
        expect(widget.metric!.rows).toHaveLength(7)
        expect(list()).toEqual([widget])
    })

    it.each([
        ['headcount_total', 'TOTAL', 100, 0],
        ['headcount_by_company', 'BY_CATEGORY', 100, 7],
        ['hires', 'BY_CATEGORY', 5, 7],
        ['leavers', 'BY_CATEGORY', 3, 7],
    ])('%s의 숫자를 준다', (metric_id, display, total, count) => {
        add('칸', metric_id)

        const [{ metric }] = list()
        expect(metric).toMatchObject({ display, total, unit: '명', base_month: '2026-11', is_sample: true })
        expect(metric!.rows).toHaveLength(count)
    })

    it('지표 칸이 빈 기존 행도 조회, 제목 수정, 삭제가 된다', () => {
        container.cradle.widgetSheet.append(
            { 칸_id: '1', 제목: '기존 칸', 등록시각: 'at', 수정시각: 'at', 삭제시각: '', 지표: '' })

        const [widget] = list()

        expect(widget).toEqual({ widget_id: 1, title: '기존 칸', updated_at: 'at', metric_id: null, metric: null })
        const renamed = change(widget, '바꿈')
        expect(renamed.status).toBe(200)
        expect(rows()[0].지표).toBe('')
        expect(remove(renamed.data as WidgetResponse)).toEqual({ status: 200, data: null })
    })

    it('지표만 바꾸면 지표와 수정시각이 바뀌고, 고르지 않음으로 되돌릴 수 있다', () => {
        const widget = add()
        const [before] = rows()

        const chosen = change(widget, widget.title, 'leavers').data as WidgetResponse

        expect(chosen).toMatchObject({ metric_id: 'leavers', metric: { name: '퇴사', total: 3 } })
        expect(chosen.updated_at).not.toBe(widget.updated_at)
        expect(rows()).toEqual([{ ...before, 지표: 'leavers', 수정시각: chosen.updated_at }])
        const cleared = change(chosen, chosen.title, null).data as WidgetResponse
        expect(cleared).toMatchObject({ metric_id: null, metric: null })
        expect(rows()).toEqual([{ ...before, 수정시각: cleared.updated_at }])
    })

    it('제목과 지표가 모두 같으면 200이고 시트와 로그가 그대로다', () => {
        const widget = add('입사', 'hires')
        const before = rows()

        expect(change(widget, '입사', 'hires')).toEqual({ status: 200, data: widget })
        expect(rows()).toEqual(before)
        expect(savedLogs(container.cradle).filter(([, message]) => message.startsWith('대시보드 칸 수정'))).toEqual([])
    })

    it.each([undefined, 1, true, ['hires'], {}])('metric_id가 %j이면 추가와 수정이 400이고 시트가 그대로다', (metric_id) => {
        const widget = add()
        const before = rows()
        const { widget_id, updated_at } = widget

        // undefined는 빠뜨린 것이다. change의 기본값을 거치지 않게 put을 직접 부른다
        expect(post({ title: '새 칸', metric_id })).toEqual(invalid('metric_id'))
        expect(put({ widget_id, updated_at, title: '바꿈', metric_id })).toEqual(invalid('metric_id'))
        expect(rows()).toEqual(before)
    })

    it.each(['', 'labor_cost', '입사'])('metric_id %j는 추가와 수정이 400이고 시트가 그대로다', (metric_id) => {
        const widget = add()
        const before = rows()

        expect(post({ title: '새 칸', metric_id })).toEqual(NO_METRIC)
        expect(change(widget, '바꿈', metric_id)).toEqual(NO_METRIC)
        expect(rows()).toEqual(before)
    })

    it('목록에서 뺀 지표의 칸은 제목만 고칠 수 있고, 다른 칸에는 고를 수 없다', () => {
        add('옛 지표')
        const other = add('다른 칸', 'hires')
        container.cradle.widgetSheet.update('칸_id', { 칸_id: '1', 지표: 'removed' })

        const response = serverApi({ method: 'GET', url: '/dashboard/widgets', token: admin })
        const [old, second] = (response.data as WidgetListResponse).widgets
        expect(response.status).toBe(200)
        expect(old).toMatchObject({ metric_id: 'removed', metric: null })
        expect(second).toEqual(other)

        expect(change(other, '바꿈', 'removed')).toEqual(NO_METRIC)
        const renamed = change(old, '바꿈', 'removed')
        expect(renamed).toMatchObject({ status: 200, data: { title: '바꿈', metric_id: 'removed', metric: null } })
        expect(rows().map((row) => row.지표)).toEqual(['removed', 'hires'])
    })

    it('두 칸에 같은 지표를 저장할 수 있다', () => {
        add('첫째', 'hires')
        add('둘째', 'hires')

        expect(list().map((widget) => widget.metric_id)).toEqual(['hires', 'hires'])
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

        expect(post({ title, metric_id: null })).toEqual(badRequest(message))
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

        expect(put({ widget_id, updated_at, title: '바꿈', metric_id: null })).toEqual(invalid('widget_id'))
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

        expect(put({ widget_id: 1, updated_at, title: '바꿈', metric_id: null })).toEqual(invalid('updated_at'))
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
        { method: 'POST', url: URL, data: { title: '새 칸', metric_id: 'hires', ...extra } },
        { method: 'PUT', url: URL, data: { widget_id: widget.widget_id, updated_at: widget.updated_at, title: '바꿈', metric_id: 'hires', ...extra } },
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

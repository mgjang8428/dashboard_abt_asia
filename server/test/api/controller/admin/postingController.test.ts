import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asValue } from 'awilix/browser'
import { GoogleSheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { container } from '../../../../src/config/container.ts'
import { POSTING_HEADERS } from '../../../../src/domain/posting/repository/mapper/postingMapper.ts'
import { serverApi } from '../../../../src/main.ts'
import { beforeNextLock, insertEmployee, insertPosting, registerFakes, takeLogs, writeStatus } from '../../../support/fakes.ts'

/** 권한을 가진 사람을 만들고 계정 번호와 로그인 토큰을 돌려준다. */
function login(roleId: number) {
    const { accountService, sessionService } = container.cradle
    const employeeId = insertEmployee(container.cradle, `사람${roleId}`)
    const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
    return { accountId: account_id, token: sessionService.create(account_id).accessToken }
}

describe('PUT /admin/postings/body', () => {
    const OLD = '<p>처음 본문</p>'
    const NEW = '<h2>새 본문</h2>\n<p>둘째 줄</p>'
    const CREATED = '2026-12-01T00:00:00+09:00'
    const FORBIDDEN = { status: 403, data: { code: 'FORBIDDEN', message: '관리자만 사용할 수 있습니다' } }
    const invalid = (message: string) => ({ status: 400, data: { code: 'INVALID', message } })
    const CONFLICT = invalid('다른 사람이 먼저 고쳤습니다. 내용을 복사해 두고 다시 열어 주세요')

    let adminId: number
    let token: string

    beforeEach(() => {
        const { cradle } = registerFakes(container)
        const common = { title: '공고', job: '직무', status: '진행', link: 'https://example.com/p', created_at: CREATED, updated_at: CREATED }
        insertPosting(cradle, { ...common, posting_id: 'P-1', body_html: '<p>삭제된 행</p>', deleted_at: CREATED })
        insertPosting(cradle, { ...common, posting_id: 'P-1', body_html: OLD })
        insertPosting(cradle, { ...common, posting_id: 'P-2', body_html: '<p>둘째 공고</p>' })
        insertPosting(cradle, { ...common, posting_id: 'P-9', body_html: OLD, deleted_at: CREATED })
        ;({ accountId: adminId, token } = login(1))
    })

    const rows = () => container.cradle.postingSheet.read().rows.map(({ record }) => record)

    const save = (values: Record<string, unknown> = {}, as: string | undefined = token) => serverApi({
        method: 'PUT', url: '/admin/postings/body', token: as,
        data: { posting_id: 'P-1', body_html: NEW, original_body_html: OLD, ...values },
    })

    it('삭제된 행이 위에 있어도 유효한 행의 본문_html과 수정시각만 쓴다', () => {
        const before = rows()
        const updateRow = vi.spyOn(container.cradle.postingSheet, 'updateRow')

        expect(save()).toEqual({ status: 200, data: { body_html: NEW } })

        const at = rows()[1].수정시각
        expect(at).not.toBe(CREATED)
        expect(updateRow.mock.calls).toEqual([[3, { 본문_html: NEW, 수정시각: at }]])
        expect(rows()).toEqual(before.map((row, index) => (index === 1 ? { ...row, 본문_html: NEW, 수정시각: at } : row)))
    })

    it('빈 본문도 저장한다', () => {
        expect(save({ body_html: ' \n ' })).toEqual({ status: 200, data: { body_html: '' } })
        expect(rows()[1].본문_html).toBe('')
    })

    it.each([OLD, `  \r\n${OLD}\n\t `])('지금 본문과 같은 값(%j)이면 쓰지 않고 로그도 없다', (body_html) => {
        const before = rows()
        takeLogs(container.cradle)
        const info = vi.spyOn(container.cradle.logger, 'info')

        expect(save({ body_html })).toEqual({ status: 200, data: { body_html: OLD } })

        expect(rows()).toEqual(before)
        expect(info).not.toHaveBeenCalled()
        info.mockRestore()
    })

    it('줄바꿈 방식만 다르면 같은 값이고, 처음 읽은 본문의 줄바꿈이 달라도 저장한다', () => {
        expect(save().status).toBe(200)
        const at = rows()[1].수정시각
        const crlf = NEW.replaceAll('\n', '\r\n')

        expect(save({ body_html: crlf, original_body_html: OLD })).toEqual({ status: 200, data: { body_html: NEW } })
        expect(rows()[1].수정시각).toBe(at)
        expect(save({ body_html: OLD, original_body_html: crlf }).status).toBe(200)
        expect(rows()[1].본문_html).toBe(OLD)
    })

    it('편집을 시작한 뒤 본문이 바뀌었으면 400이고 먼저 저장한 본문이 남는다', () => {
        beforeNextLock(container.cradle.lock, () => { save({ body_html: '<p>먼저 저장</p>' }) })

        expect(save()).toEqual(CONFLICT)
        expect(rows()[1].본문_html).toBe('<p>먼저 저장</p>')
    })

    it.each([2, 3])('권한 %i은 403이고 시트가 그대로다', (roleId) => {
        const before = rows()

        expect(save({}, login(roleId).token).status).toBe(403)
        expect(rows()).toEqual(before)
    })

    it('로그인하지 않으면 401이고 시트가 그대로다', () => {
        const before = rows()

        expect(serverApi({ method: 'PUT', url: '/admin/postings/body', data: {} }).status).toBe(401)
        expect(rows()).toEqual(before)
    })

    it('잠금을 기다리는 동안 차단된 관리자는 403이고 시트가 그대로다', () => {
        const before = rows()
        beforeNextLock(container.cradle.lock, () => writeStatus(container.cradle, adminId, '차단'))

        expect(save()).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)
    })

    it('잠금을 기다리는 동안 권한을 잃은 관리자도 403이다', () => {
        const before = rows()
        const { accountSheet, lock } = container.cradle
        beforeNextLock(lock, () => accountSheet.update('계정_id', { 계정_id: String(adminId), 권한_id: '3' }))

        expect(save()).toEqual(FORBIDDEN)
        expect(rows()).toEqual(before)
    })

    it.each<[string, Record<string, unknown>, string]>([
        ['45,001자', { body_html: 'a'.repeat(45_001) }, '본문은 45,000자까지 저장할 수 있습니다'],
        ['=로 시작', { body_html: '  =1+1' }, '본문은 =로 시작할 수 없습니다'],
        ['posting_id 없음', { posting_id: undefined }, 'posting_id이(가) 올바르지 않습니다'],
        ['빈 posting_id', { posting_id: '' }, 'posting_id이(가) 올바르지 않습니다'],
        ['body_html 없음', { body_html: undefined }, 'body_html이(가) 올바르지 않습니다'],
        ['문자열이 아닌 body_html', { body_html: 1 }, 'body_html이(가) 올바르지 않습니다'],
        ['original_body_html 없음', { original_body_html: undefined }, 'original_body_html이(가) 올바르지 않습니다'],
        ['없는 공고', { posting_id: 'P-없음' }, '공고가 없습니다'],
        ['삭제된 공고', { posting_id: 'P-9' }, '공고가 없습니다'],
    ])('%s이면 400이고 시트가 그대로다', (_name, values, message) => {
        const before = rows()

        expect(save(values)).toEqual(invalid(message))
        expect(rows()).toEqual(before)
    })

    it('로그에는 공고 번호만 있고 본문이 없다', () => {
        takeLogs(container.cradle)
        const messages: string[] = []
        for (const method of ['debug', 'info', 'warn', 'warnOnce', 'error'] as const) {
            vi.spyOn(container.cradle.logger, method).mockImplementation((message: string) => { messages.push(message) })
        }

        save()

        expect(messages).toContain('공고 본문 수정: 공고 P-1')
        expect(messages.join('\n')).not.toContain('본문</')
        vi.restoreAllMocks()
    })
})

/** 값 변환(수식, 숫자, 작은따옴표)은 흉내 내지 않는다. 실제 SheetClient가 넘기는 값과 읽어서 다듬는 것만 확인한다. */
describe('긴 본문의 저장과 다시 읽기 (실제 SheetClient)', () => {
    let grid: string[][]
    let writes: string[]

    beforeEach(() => {
        grid = [[...POSTING_HEADERS], POSTING_HEADERS.map((header) => (header === '공고_id' ? 'P-1' : ''))]
        writes = []
        const range = (row: number, column: number, rowCount: number, columnCount: number) => ({
            getValues: () => grid.slice(row - 1, row - 1 + rowCount).map((cells) => cells.slice(column - 1, column - 1 + columnCount)),
            setNumberFormat(format: string) {
                writes.push(format)
                return this
            },
            setValues(values: string[][]) {
                writes.push('values')
                values.forEach((cells, y) => grid[row - 1 + y].splice(column - 1, cells.length, ...cells))
                return this
            },
        })
        const sheet = {
            getLastRow: () => grid.length,
            getLastColumn: () => grid[0].length,
            getRange: range,
            getDataRange: () => range(1, 1, grid.length, grid[0].length),
        }
        vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'sheet-id' }) })
        vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sheet }) })
        registerFakes(container).register({ postingSheet: asValue(new GoogleSheetClient('공고', POSTING_HEADERS)) })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    /** 정확히 45,000자(UTF-16 길이)의 HTML. */
    function longHtml(): string {
        const chunk = [
            '<h2>담당 업무 😀👨‍👩‍👧</h2>',
            '<p class="a" title=\'작은따옴표\'>"큰따옴표" \'작은따옴표\' &nbsp;&amp;&lt;&gt; 연속    공백</p>',
            '',
            '\t<table>',
            '\t    <tr><td>표</td><td>= + - 001 2026-12-31</td></tr>',
            '\t</table>',
            '',
        ].join('\n')
        const head = chunk.repeat(Math.floor((45_000 - 7) / chunk.length))
        return `${head}<p>${'가'.repeat(45_000 - head.length - 7)}</p>`
    }

    it('저장한 뒤 다시 읽으면 글자가 모두 같고 맨 앞뒤 공백만 지운다', () => {
        const { token } = login(1)
        const html = longHtml()
        expect(html).toHaveLength(45_000)

        const saved = serverApi({
            method: 'PUT', url: '/admin/postings/body', token,
            data: { posting_id: 'P-1', body_html: ` \n\t${html}\n\n  `, original_body_html: '' },
        })

        expect(saved).toEqual({ status: 200, data: { body_html: html } })
        expect(serverApi({ method: 'GET', url: '/postings/body', token, params: { posting_id: 'P-1' } }))
            .toEqual({ status: 200, data: { body_html: html } })
        // 본문_html과 수정시각 모두 텍스트 서식을 먼저 정하고 쓴다
        expect(writes).toEqual(['@', 'values', '@', 'values'])
    })
})

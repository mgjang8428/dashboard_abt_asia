import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResumeExtractResponse } from '../../../../src/api/dto/admin/applicantDto.ts'
import { container } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { insertEmployee, registerFakes, savedLogs } from '../../../support/fakes.ts'

const API_KEY = 'SecretApiKey-123'
const FILE = btoa('%PDF-1.7 secret-file-content')
const VALUES = { name: '비밀이름', email: 'secret@example.com', career_summary: 'A사\nB사', desired_salary: '회사 내규에 따름' }

const output = (text: string) => JSON.stringify({
    id: 'secret-id', status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }],
})

describe('POST /admin/applicants/extract', () => {
    const fetch = vi.fn()
    let properties: Record<string, string>
    let consoleCalls: () => string

    beforeEach(() => {
        registerFakes(container)
        properties = { GEMINI_API_KEY: API_KEY }
        vi.stubGlobal('PropertiesService', {
            getScriptProperties: () => ({ getProperty: (name: string) => properties[name] ?? null }),
        })
        vi.stubGlobal('UrlFetchApp', { fetch })
        const spies = (['log', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}))
        consoleCalls = () => JSON.stringify(spies.map((spy) => spy.mock.calls))
        respond(200, output(JSON.stringify(VALUES)))
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        fetch.mockReset()
    })

    function respond(status: number, body: string): void {
        fetch.mockReturnValue({ getResponseCode: () => status, getContentText: () => body })
    }

    function login(roleId: number): string {
        const { accountService, sessionService } = container.cradle
        const employeeId = insertEmployee(container.cradle)
        const { account_id } = accountService.create({ employee_id: employeeId, email: `user${employeeId}@example.com`, role_id: roleId })
        return sessionService.create(account_id).accessToken
    }

    const extract = (data: unknown = { file: FILE }, token: string | undefined = login(1)) =>
        serverApi({ method: 'POST', url: '/admin/applicants/extract', token, data })

    /** 응답, console, 시트 로그 어디에도 민감한 값이 없다. */
    function expectNoSecrets(response: unknown): void {
        const everything = JSON.stringify(response) + consoleCalls() + JSON.stringify(savedLogs(container.cradle))
        for (const secret of [API_KEY, FILE, 'secret', '비밀']) {
            expect(everything).not.toContain(secret)
        }
    }

    function expectFailure(response: unknown, message: string): void {
        expect(response).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(savedLogs(container.cradle)).toContainEqual(['WARN', message])
        expectNoSecrets(response)
    }

    it('관리자가 PDF를 보내면 네 값을 받고, 시트와 잠금을 쓰지 않는다', () => {
        const token = login(1)
        const { applicantSheet, stageHistorySheet, lock } = container.cradle
        const before = [applicantSheet.read().rows, stageHistorySheet.read().rows]
        const run = vi.spyOn(lock, 'run')

        const response = extract({ file: FILE }, token)

        expect(response).toEqual({ status: 200, data: { ...VALUES, invalid_fields: [] } })
        expect([applicantSheet.read().rows, stageHistorySheet.read().rows]).toEqual(before)
        expect(run).not.toHaveBeenCalled()
        const everything = consoleCalls() + JSON.stringify(savedLogs(container.cradle))
        for (const secret of [API_KEY, FILE, 'secret', '비밀']) {
            expect(everything).not.toContain(secret)
        }
    })

    it('키는 헤더에만 담고, 보관을 끄고 도구 없이 네 값만 요청한다', () => {
        extract()

        const [url, options] = fetch.mock.calls[0]
        expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions')
        expect(options).toMatchObject({
            method: 'post',
            contentType: 'application/json',
            headers: { 'x-goog-api-key': API_KEY, 'Api-Revision': '2026-05-20' },
            muteHttpExceptions: true,
        })
        expect(options.payload).not.toContain(API_KEY)
        const payload = JSON.parse(options.payload)
        expect(Object.keys(payload).sort()).toEqual(['input', 'model', 'response_format', 'store'])
        expect(payload).toMatchObject({ model: 'gemini-3.5-flash-lite', store: false })
        expect(payload.input[0]).toEqual({ type: 'document', data: FILE, mime_type: 'application/pdf' })
        expect(payload.input[1].type).toBe('text')
        const fields = ['name', 'email', 'career_summary', 'desired_salary']
        expect(payload.response_format.schema.required).toEqual(fields)
        expect(Object.values(payload.response_format.schema.properties)).toEqual(fields.map(() => ({ type: ['string', 'null'] })))
    })

    it('빠졌거나 문자열이 아니거나 빈 값은 null이고, 요청하지 않은 값은 버린다', () => {
        respond(200, output(JSON.stringify({ name: '지원자', email: 1, career_summary: '  ', phone: '010' })))

        expect(extract().data).toEqual<ResumeExtractResponse>(
            { name: '지원자', email: null, career_summary: null, desired_salary: null, invalid_fields: [] },
        )
    })

    it('로그인하지 않으면 401, 관리자가 아니면 403이고 Gemini를 부르지 않는다', () => {
        expect(serverApi({ method: 'POST', url: '/admin/applicants/extract', data: { file: FILE } }).status).toBe(401)
        expect(extract({ file: FILE }, login(2)).status).toBe(403)
        expect(extract({ file: FILE }, login(3)).status).toBe(403)
        expect(fetch).not.toHaveBeenCalled()
    })

    it.each<[string, unknown]>([
        ['data가 null', null],
        ['file 없음', {}],
        ['빈 문자열', { file: '' }],
        ['문자열 아님', { file: 1 }],
        ['PDF 아님', { file: btoa('PK secret') }],
        ['%PDF 뒤가 다름', { file: btoa('%PDF+1.7') }],
    ])('%s: 400이고 Gemini를 부르지 않는다', (_name, data) => {
        expect(extract(data)).toEqual({ status: 400, data: { code: 'INVALID', message: 'PDF 파일만 읽을 수 있습니다' } })
        expect(fetch).not.toHaveBeenCalled()
    })

    it('20MB까지 보내고, 넘으면 400이다', () => {
        const pdf = (bytes: number) => btoa('%PDF-'.padEnd(bytes, 'a'))
        const limit = 20 * 1024 * 1024

        expect(extract({ file: pdf(limit) }).status).toBe(200)
        fetch.mockClear()
        expect(extract({ file: pdf(limit + 1) }))
            .toEqual({ status: 400, data: { code: 'INVALID', message: '20MB 이하의 파일만 읽을 수 있습니다' } })
        expect(fetch).not.toHaveBeenCalled()
    })

    it('키가 없으면 Gemini를 부르지 않는다', () => {
        delete properties.GEMINI_API_KEY

        expectFailure(extract(), '이력서 읽기 실패: 키 없음')
        expect(fetch).not.toHaveBeenCalled()
    })

    it.each<[number, unknown, string]>([
        [401, { status: 'UNAUTHENTICATED' }, '인증 실패 (HTTP 401, UNAUTHENTICATED)'],
        [403, { code: 403, status: 'PERMISSION_DENIED' }, '인증 실패 (HTTP 403, PERMISSION_DENIED)'],
        [429, { code: 'too_many_requests' }, '한도 초과 (HTTP 429, too_many_requests)'],
        [500, { status: 'INTERNAL' }, '서버 오류 (HTTP 500, INTERNAL)'],
        [503, { code: 503 }, '서버 오류 (HTTP 503)'],
        [400, { code: 'secret value', status: API_KEY }, '요청 거부 (HTTP 400)'],
    ])('Gemini가 %i이면 종류, 상태, 안전한 코드만 알린다', (status, error, detail) => {
        respond(status, JSON.stringify({ error: { ...(error as object), message: `secret ${API_KEY}` } }))

        expectFailure(extract(), `이력서 읽기 실패: ${detail}`)
    })

    it('fetch가 실패하면 원래 메시지를 버린다', () => {
        fetch.mockImplementation(() => {
            throw new Error(`secret ${API_KEY} ${FILE}`)
        })

        expectFailure(extract(), '이력서 읽기 실패: 연결 실패')
    })

    it.each<[string, string, string]>([
        ['JSON 아님', '<html>secret</html>', '형식 오류 (HTTP 200)'],
        ['steps 없음', '{"output":"secret","비밀":1}', '형식 오류 (HTTP 200, 필드: output)'],
        ['마지막 단계가 결과가 아님', '{"steps":[{"type":"thought"}]}', '형식 오류 (HTTP 200, 필드: steps)'],
        ['결과 글이 JSON 아님', output('secret'), '형식 오류 (HTTP 200, 필드: id status steps)'],
        ['결과가 객체 아님', output('["secret"]'), '형식 오류 (HTTP 200, 필드: id status steps)'],
    ])('%s: 값 없이 형식 오류로 알린다', (_name, body, detail) => {
        respond(200, body)

        expectFailure(extract(), `이력서 읽기 실패: ${detail}`)
    })
})

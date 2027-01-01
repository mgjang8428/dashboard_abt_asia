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

    function expectFailure(response: unknown, message: string, log: string): void {
        expect(response).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(savedLogs(container.cradle)).toContainEqual(['WARN', log])
        expectNoSecrets(response)
    }

    const EMPTY = { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [] }

    /** Gemini가 values를 돌려줄 때의 응답 data. */
    function read(values: Record<string, unknown>): unknown {
        respond(200, output(JSON.stringify(values)))
        return extract().data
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
        for (const secret of [API_KEY, FILE, 'secret', '비밀', '회사 내규']) {
            expect(everything).not.toContain(secret)
        }
    })

    it.each<[string, string | null]>([
        ['4,500만원', '4500'],
        ['4500만원', '4500'],
        ['4천5백만원', '4500'],
        ['45,000,000원', '4500'],
        ['1억 2,000만원', '12000'],
        ['회사 내규에 따름', '회사 내규에 따름'],
        ['협의', '협의'],
        ['4,500 ~ 5,000만원', '4,500 ~ 5,000만원'],
        ['4,500만원 이상', '4,500만원 이상'],
        ['월 300만원', '월 300만원'],
        ['4,500', '4,500'],
        ['45,005,000원', '45,005,000원'],
        ['4500', '4500'],
        ['45000000', null],
        ['11억원', null],
        ['4,500 (현재 4,000에서 협의)', null],
        ['직전 4,000만원', null],
        ['이전 연봉 수준', null],
        ['기존 대비 10% 인상', null],
        ['가'.repeat(101), null],
    ])('희망 연봉 %s -> %s', (text, expected) => {
        expect(read({ desired_salary: text })).toEqual({
            ...EMPTY,
            desired_salary: expected,
            invalid_fields: expected === null ? ['desired_salary'] : [],
        })
    })

    it.each<[string, string]>([
        ['name', '가'.repeat(51)],
        ['name', '=secret'],
        ['email', 'secret-at-example.com'],
        ['email', `${'a'.repeat(250)}@b.co`],
        ['email', '=a@example.com'],
        ['career_summary', '가'.repeat(1001)],
        ['career_summary', '=secret'],
        ['desired_salary', '=4500만원'],
        ['desired_salary', '45.5'],
        ['desired_salary', '0'],
    ])('규칙에 어긋난 %s(%s)만 비우고 이름을 알린다', (field, value) => {
        const response = read({ ...VALUES, [field]: value })

        expect(response).toEqual({ ...VALUES, [field]: null, invalid_fields: [field] })
        const logs = consoleCalls() + JSON.stringify(savedLogs(container.cradle))
        // '0'처럼 짧은 값은 로그의 시각에도 있어 빼고 본다
        for (const secret of [API_KEY, FILE, 'secret', '비밀', ...(value.length > 5 ? [value] : [])]) {
            expect(logs).not.toContain(secret)
        }
    })

    it('한도까지의 값은 그대로 받는다', () => {
        const values = { ...VALUES, name: '가'.repeat(50), career_summary: '가'.repeat(1000), desired_salary: '가'.repeat(100) }

        expect(read(values)).toEqual({ ...values, invalid_fields: [] })
    })

    it('자모가 나뉜 한글은 합친 뒤 글자 수를 센다', () => {
        const values = { ...VALUES, name: '각'.repeat(50), career_summary: '각'.repeat(1000) }

        expect(read({ ...values, name: values.name.normalize('NFD'), career_summary: values.career_summary.normalize('NFD') }))
            .toEqual(read(values))
        expect(read(values)).toMatchObject({ name: values.name, invalid_fields: [] })
    })

    it('앞뒤 공백을 지우고, 이름과 희망 연봉의 줄바꿈은 공백으로 바꾼다', () => {
        const values = { name: ' 홍\r\n길동 ', email: ' a@example.com\n', career_summary: ' A사\r\nB사 ', desired_salary: '1억\n2,000만원\n' }

        expect(read(values)).toEqual(
            { name: '홍 길동', email: 'a@example.com', career_summary: 'A사\nB사', desired_salary: '12000', invalid_fields: [] },
        )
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

    const UNAVAILABLE = '이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요'
    const NO_RESULT = 'Gemini에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요'

    it('키가 없으면 Gemini를 부르지 않고, 로그는 한 번만 적는다', () => {
        delete properties.GEMINI_API_KEY
        const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

        expectFailure(extract(), UNAVAILABLE, '이력서 읽기 실패: 키 없음')
        expect(warnOnce.mock.calls).toEqual([['이력서 읽기 실패: 키 없음']])
        expect(fetch).not.toHaveBeenCalled()
    })

    it.each<[number, string, string]>([
        [401, UNAVAILABLE, '인증 실패 (401)'],
        [403, UNAVAILABLE, '인증 실패 (403)'],
        [400, NO_RESULT, '요청 거부 (400)'],
        [404, NO_RESULT, '요청 거부 (404)'],
        [429, NO_RESULT, '한도 초과 (429)'],
        [500, NO_RESULT, '서버 오류 (500)'],
        [503, NO_RESULT, '서버 오류 (503)'],
    ])('Gemini가 %i이면 안내하고, 종류와 상태만 남긴다', (status, message, log) => {
        respond(status, JSON.stringify({ error: { code: 'secret_code', message: `secret ${API_KEY}` } }))

        expectFailure(extract(), message, `이력서 읽기 실패: ${log}`)
    })

    it('fetch가 실패하면 원래 메시지를 버린다', () => {
        fetch.mockImplementation(() => {
            throw new Error(`secret ${API_KEY} ${FILE}`)
        })

        expectFailure(extract(), NO_RESULT, '이력서 읽기 실패: 연결 실패')
    })

    it.each<[string, string]>([
        ['JSON 아님', '<html>secret</html>'],
        ['steps 없음', '{"output":"secret","비밀":1}'],
        ['마지막 단계가 결과가 아님', '{"steps":[{"type":"thought"}]}'],
        ['결과 글이 JSON 아님', output('secret')],
        ['결과가 객체 아님', output('["secret"]')],
    ])('%s: 200이고 네 값이 null이며 WARN만 남긴다', (_name, body) => {
        respond(200, body)

        const response = extract()

        expect(response).toEqual({ status: 200, data: EMPTY })
        expect(savedLogs(container.cradle)).toContainEqual(['WARN', '이력서 읽기: 결과의 형식이 다름 (200)'])
        expectNoSecrets(response)
    })

    it('JSON.parse의 에러에 섞인 값은 남기지 않는다', () => {
        const token = login(1)
        const parse = JSON.parse
        vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
            if (text === 'broken') {
                throw new SyntaxError(`secret ${API_KEY} ${FILE}`)
            }
            return parse(text, reviver)
        })
        respond(200, 'broken')

        const response = extract({ file: FILE }, token)

        expect(response).toEqual({ status: 200, data: EMPTY })
        expectNoSecrets(response)
    })
})

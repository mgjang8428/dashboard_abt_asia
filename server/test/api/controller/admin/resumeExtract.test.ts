import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ResumeExtractResponse } from '../../../../src/api/dto/admin/applicantDto.ts'
import { container } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { insertEmployee, savedLogs } from '../../../support/fakes.ts'
import { registerFakesWithProperties } from '../../../support/properties.ts'

const API_KEY = 'SecretApiKey-123'
const FILE = btoa('%PDF-1.7 secret-file-content')
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'
const VALUES = { name: '비밀이름', email: 'secret@example.com', career_summary: 'A사\nB사', desired_salary: '회사 내규에 따름' }

const output = (text: string) => JSON.stringify({
    id: 'secret-id', status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }],
})

describe('POST /admin/applicants/extract', () => {
    const fetch = vi.fn()
    let properties: Record<string, string>
    let consoleCalls: () => string

    beforeEach(() => {
        properties = registerFakesWithProperties().properties.values
        properties.SYS_SET_AI_PROVIDER = 'gemini'
        // 다른 AI로 보내면 드러나도록 두 키를 모두 넣는다
        properties.GEMINI_API_KEY = API_KEY
        properties.ANTHROPIC_API_KEY = API_KEY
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

    /** 부른 주소. */
    const urls = () => fetch.mock.calls.map(([url]) => url)

    /** 화면에 지금 설정의 AI가 보이는 요청. */
    const request = (file = FILE) => ({ file, provider: properties.SYS_SET_AI_PROVIDER })

    const extract = (data: unknown = request(), token: string | undefined = login(1)) =>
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

    const EMPTY = { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider: 'gemini' }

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

        const response = extract(request(), token)

        expect(response).toEqual({ status: 200, data: { ...VALUES, invalid_fields: [], provider: 'gemini' } })
        expect([applicantSheet.read().rows, stageHistorySheet.read().rows]).toEqual(before)
        expect(run).not.toHaveBeenCalled()
        expect(urls()).toEqual([GEMINI_URL])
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

        expect(response).toEqual({ ...VALUES, [field]: null, invalid_fields: [field], provider: 'gemini' })
        const logs = consoleCalls() + JSON.stringify(savedLogs(container.cradle))
        // '0'처럼 짧은 값은 로그의 시각에도 있어 빼고 본다
        for (const secret of [API_KEY, FILE, 'secret', '비밀', ...(value.length > 5 ? [value] : [])]) {
            expect(logs).not.toContain(secret)
        }
    })

    it('한도까지의 값은 그대로 받는다', () => {
        const values = { ...VALUES, name: '가'.repeat(50), career_summary: '가'.repeat(1000), desired_salary: '가'.repeat(100) }

        expect(read(values)).toEqual({ ...values, invalid_fields: [], provider: 'gemini' })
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
            { name: '홍 길동', email: 'a@example.com', career_summary: 'A사\nB사', desired_salary: '12000', invalid_fields: [], provider: 'gemini' },
        )
    })

    it('키는 헤더에만 담고, 보관을 끄고 도구 없이 네 값만 요청한다', () => {
        extract()

        const [url, options] = fetch.mock.calls[0]
        expect(url).toBe(GEMINI_URL)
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
            { name: '지원자', email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider: 'gemini' },
        )
    })

    it('로그인하지 않으면 401, 관리자가 아니면 403이고 Gemini를 부르지 않는다', () => {
        expect(serverApi({ method: 'POST', url: '/admin/applicants/extract', data: request() }).status).toBe(401)
        expect(extract(request(), login(2)).status).toBe(403)
        expect(extract(request(), login(3)).status).toBe(403)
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

        expect(extract(request(pdf(limit))).status).toBe(200)
        fetch.mockClear()
        expect(extract(request(pdf(limit + 1))))
            .toEqual({ status: 400, data: { code: 'INVALID', message: '20MB 이하의 파일만 읽을 수 있습니다' } })
        expect(fetch).not.toHaveBeenCalled()
    })

    const UNAVAILABLE = '이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요'
    const NO_RESULT = 'Gemini에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요'

    it('키가 없으면 Claude 키가 있어도 아무 곳도 부르지 않고, 로그는 한 번만 적는다', () => {
        delete properties.GEMINI_API_KEY
        const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

        expectFailure(extract(), UNAVAILABLE, '이력서 읽기 실패: Gemini, 키 없음')
        expect(warnOnce.mock.calls).toEqual([['이력서 읽기 실패: Gemini, 키 없음']])
        expect(fetch).not.toHaveBeenCalled()
    })

    it.each<[number, string, string]>([
        [401, UNAVAILABLE, '인증 실패 (401)'],
        [403, UNAVAILABLE, '인증 실패 (403)'],
        [400, NO_RESULT, '요청 거부 (400)'],
        [404, NO_RESULT, '요청 거부 (404)'],
        [402, UNAVAILABLE, '결제 필요 (402)'],
        [429, NO_RESULT, '한도 초과 (429)'],
        [500, NO_RESULT, '서버 오류 (500)'],
        [503, NO_RESULT, '서버 오류 (503)'],
    ])('Gemini가 %i이면 안내하고, 종류와 상태만 남긴다', (status, message, log) => {
        respond(status, JSON.stringify({ error: { code: 'secret_code', message: `secret ${API_KEY}` } }))

        expectFailure(extract(), message, `이력서 읽기 실패: Gemini, ${log}`)
        expect(urls()).toEqual([GEMINI_URL])
    })

    it('fetch가 실패하면 원래 메시지를 버리고 다른 AI를 부르지 않는다', () => {
        fetch.mockImplementation(() => {
            throw new Error(`secret ${API_KEY} ${FILE}`)
        })

        expectFailure(extract(), NO_RESULT, '이력서 읽기 실패: Gemini, 연결 실패')
        expect(urls()).toEqual([GEMINI_URL])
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
        expect(urls()).toEqual([GEMINI_URL])
        expect(savedLogs(container.cradle)).toContainEqual(['WARN', '이력서 읽기: Gemini, 결과의 형식이 다름 (200)'])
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

        const response = extract(request(), token)

        expect(response).toEqual({ status: 200, data: EMPTY })
        expectNoSecrets(response)
    })

    it.each<[string, unknown]>([
        ['없음', undefined],
        ['null', null],
        ['모르는 AI', 'openai'],
        ['대문자', 'Gemini'],
    ])('요청의 provider가 %s이면 400이고 어느 주소도 부르지 않는다', (_name, provider) => {
        expect(extract({ file: FILE, provider }))
            .toEqual({ status: 400, data: { code: 'INVALID', message: 'provider이(가) 올바르지 않습니다' } })
        expect(fetch).not.toHaveBeenCalled()
    })

    it.each([['gemini', 'claude'], ['claude', 'gemini']])('설정이 %s인데 화면의 AI가 %s이면 400이고 부르지도 기록하지도 않는다', (setting, shown) => {
        Object.assign(properties, { SYS_SET_AI_PROVIDER: setting, ANTHROPIC_API_KEY: API_KEY })

        const response = extract({ file: FILE, provider: shown })

        expect(response).toEqual({
            status: 400,
            data: { code: 'INVALID', message: '사용하는 AI가 바뀌었습니다. AI 이름을 확인하고 파일을 다시 골라 주세요' },
        })
        expect(fetch).not.toHaveBeenCalled()
        expect(savedLogs(container.cradle).filter(([level]) => level === 'WARN')).toEqual([])
        expectNoSecrets(response)
    })

    it('키가 공백뿐이면 없는 것으로 보고 부르지 않는다', () => {
        properties.GEMINI_API_KEY = '  \n '

        expectFailure(extract(), UNAVAILABLE, '이력서 읽기 실패: Gemini, 키 없음')
        expect(fetch).not.toHaveBeenCalled()
    })

    it('키 앞뒤 공백은 빼고 보낸다', () => {
        properties.GEMINI_API_KEY = ` ${API_KEY}\n`

        extract()

        expect(fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe(API_KEY)
    })

    it.each<[string, Record<string, string | undefined>]>([
        ['스위치가 off', { SYS_SET_AI_ENABLED: 'off' }],
        ['스위치 값이 잘못됨', { SYS_SET_AI_ENABLED: 'ON' }],
        ['고른 AI가 없음', { SYS_SET_AI_PROVIDER: undefined }],
        ['고른 AI가 대문자', { SYS_SET_AI_PROVIDER: 'Gemini' }],
        ['고른 AI에 공백', { SYS_SET_AI_PROVIDER: 'claude ' }],
    ])('%s: 400이고 어느 주소도 부르지 않고 로그를 남기지 않는다', (_name, values) => {
        properties.ANTHROPIC_API_KEY = API_KEY
        Object.assign(properties, values)
        const warn = vi.spyOn(container.cradle.logger, 'warn')
        const warnOnce = vi.spyOn(container.cradle.logger, 'warnOnce')

        const response = extract({ file: FILE, provider: 'gemini' })

        expect(response).toEqual(
            { status: 400, data: { code: 'INVALID', message: 'AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요' } },
        )
        expect(fetch).not.toHaveBeenCalled()
        expect(warn).not.toHaveBeenCalled()
        expect(warnOnce).not.toHaveBeenCalled()
        expect(savedLogs(container.cradle).filter(([level]) => level === 'WARN')).toEqual([])
        expectNoSecrets(response)
    })

    it('스위치가 on이면 읽는다', () => {
        properties.SYS_SET_AI_ENABLED = 'on'

        expect(extract().status).toBe(200)
    })

    describe('Claude', () => {
        const CLAUDE_URL = 'https://api.anthropic.com/v1/messages'
        const NO_RESULT_CLAUDE = 'Claude에서 결과를 받지 못했습니다. 잠시 뒤 다시 고르거나 직접 적어 주세요'

        const message = (text: string, stopReason = 'end_turn') => JSON.stringify({
            id: 'secret-id', stop_reason: stopReason,
            content: [{ type: 'thinking', thinking: 'secret', signature: 'secret' }, { type: 'text', text }],
        })

        beforeEach(() => {
            properties.SYS_SET_AI_PROVIDER = 'claude'
            properties.ANTHROPIC_API_KEY = API_KEY
            respond(200, message(JSON.stringify(VALUES)))
        })

        it('Claude만 부르고, thinking 블록이 앞에 있어도 네 값을 받는다', () => {
            const response = extract()

            expect(response).toEqual({ status: 200, data: { ...VALUES, invalid_fields: [], provider: 'claude' } })
            expect(urls()).toEqual([CLAUDE_URL])
            const everything = consoleCalls() + JSON.stringify(savedLogs(container.cradle))
            for (const secret of [API_KEY, FILE, 'secret', '비밀', '회사 내규']) {
                expect(everything).not.toContain(secret)
            }
        })

        it('같은 값이면 Gemini와 응답이 같다', () => {
            const claude = extract()
            properties.SYS_SET_AI_PROVIDER = 'gemini'
            respond(200, output(JSON.stringify(VALUES)))

            expect(extract().data).toEqual({ ...claude.data as object, provider: 'gemini' })
        })

        it('요청은 모델, 토큰 수, PDF와 지시문, 결과 형식만 담고 키는 헤더에만 있다', () => {
            properties.ANTHROPIC_API_KEY = ` ${API_KEY} `
            extract()
            properties.SYS_SET_AI_PROVIDER = 'gemini'
            respond(200, output(JSON.stringify(VALUES)))
            extract()

            const [url, options] = fetch.mock.calls[0]
            const gemini = JSON.parse(fetch.mock.calls[1][1].payload)
            expect(url).toBe(CLAUDE_URL)
            expect(options).toEqual({
                method: 'post',
                contentType: 'application/json',
                headers: { 'x-api-key': API_KEY, 'anthropic-version': '2026-10-21' },
                payload: expect.any(String),
                muteHttpExceptions: true,
            })
            expect(options.payload).not.toContain(API_KEY)
            expect(JSON.parse(options.payload)).toEqual({
                model: 'claude-haiku-5-5',
                max_tokens: 8192,
                messages: [{
                    role: 'user',
                    content: [
                        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: FILE } },
                        { type: 'text', text: gemini.input[1].text },
                    ],
                }],
                output_config: {
                    format: { type: 'json_schema', schema: { ...gemini.response_format.schema, additionalProperties: false } },
                },
            })
            expect(gemini.response_format.schema).not.toHaveProperty('additionalProperties')
        })

        it('키가 없으면 Gemini 키가 있어도 아무 곳도 부르지 않는다', () => {
            properties.ANTHROPIC_API_KEY = ' '

            expectFailure(extract(), UNAVAILABLE, '이력서 읽기 실패: Claude, 키 없음')
            expect(fetch).not.toHaveBeenCalled()
        })

        it.each<[number, string, string]>([
            [401, UNAVAILABLE, '인증 실패 (401)'],
            [402, UNAVAILABLE, '결제 필요 (402)'],
            [403, UNAVAILABLE, '인증 실패 (403)'],
            [413, NO_RESULT_CLAUDE, '요청 거부 (413)'],
            [429, NO_RESULT_CLAUDE, '한도 초과 (429)'],
            [500, NO_RESULT_CLAUDE, '서버 오류 (500)'],
            [529, NO_RESULT_CLAUDE, '서버 오류 (529)'],
        ])('Claude가 %i이면 안내하고, 종류와 상태만 남긴다', (status, guide, log) => {
            respond(status, JSON.stringify({ error: { type: 'secret_type', message: `secret ${API_KEY}` } }))

            expectFailure(extract(), guide, `이력서 읽기 실패: Claude, ${log}`)
            expect(urls()).toEqual([CLAUDE_URL])
        })

        it('연결에 실패하면 원래 메시지를 버리고 다른 AI를 부르지 않는다', () => {
            fetch.mockImplementation(() => {
                throw new Error(`secret ${API_KEY} ${FILE}`)
            })

            expectFailure(extract(), NO_RESULT_CLAUDE, '이력서 읽기 실패: Claude, 연결 실패')
            expect(urls()).toEqual([CLAUDE_URL])
        })

        it.each<[string, string]>([
            ['refusal', '응답 거절'],
            ['max_tokens', '응답 잘림'],
        ])('%s이면 결과 글이 있어도 실패다', (stopReason, kind) => {
            respond(200, message(JSON.stringify(VALUES), stopReason))

            expectFailure(extract(), NO_RESULT_CLAUDE, `이력서 읽기 실패: Claude, ${kind} (200)`)
            expect(fetch).toHaveBeenCalledTimes(1)
        })

        it.each<[string, string]>([
            ['JSON 아님', '<html>secret</html>'],
            ['stop_reason이 다름', message(JSON.stringify(VALUES), 'tool_use')],
            ['content 없음', '{"stop_reason":"end_turn","secret":1}'],
            ['text 블록 없음', '{"stop_reason":"end_turn","content":[{"type":"thinking","thinking":"secret"}]}'],
            ['결과 글이 JSON 아님', message('secret')],
            ['결과가 객체 아님', message('["secret"]')],
        ])('%s: 200이고 네 값이 null이며 WARN만 남긴다', (_name, body) => {
            respond(200, body)

            const response = extract()

            expect(response).toEqual({ status: 200, data: { ...EMPTY, provider: 'claude' } })
            expect(savedLogs(container.cradle)).toContainEqual(['WARN', '이력서 읽기: Claude, 결과의 형식이 다름 (200)'])
            expectNoSecrets(response)
        })
    })
})

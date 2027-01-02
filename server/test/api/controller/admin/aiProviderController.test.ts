import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '../../../../src/api/types.ts'
import type { Cradle } from '../../../../src/config/container.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, savedLogs } from '../../../support/fakes.ts'
import { registerFakesWithProperties } from '../../../support/properties.ts'

const GEMINI_KEY = 'SecretGeminiKey-123'
const CLAUDE_KEY = 'SecretClaudeKey-456'

describe('aiProviderController', () => {
    let cradle: Cradle
    let properties: ReturnType<typeof registerFakesWithProperties>['properties']
    let token: string
    let consoleCalls: () => string

    beforeEach(() => {
        const spies = (['log', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}))
        consoleCalls = () => JSON.stringify(spies.map((spy) => spy.mock.calls))
        ;({ cradle, properties } = registerFakesWithProperties())
        Object.assign(properties.values, { GEMINI_API_KEY: GEMINI_KEY, ANTHROPIC_API_KEY: CLAUDE_KEY })
        token = login(1)
        properties.writes.length = 0
    })
    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    const login = (roleId: number) => cradle.sessionService.create(createAccount(cradle, `${roleId}@example.com`, roleId).account_id).accessToken
    const send = (method: ApiRequest['method'], data?: unknown) => serverApi({ method, url: '/admin/settings/ai', data, token })
    const warnings = () => savedLogs(cradle).filter(([level]) => level === 'WARN').map(([, message]) => message)

    it('처음에는 스위치가 켜져 있고 고른 AI가 없다', () => {
        expect(send('GET')).toEqual({ status: 200, data: { enabled: true, provider: null, available: ['gemini', 'claude'] } })
    })

    it.each<[Record<string, string>, string[]]>([
        [{ GEMINI_API_KEY: '' }, ['claude']],
        [{ ANTHROPIC_API_KEY: ' \n ' }, ['gemini']],
        [{ GEMINI_API_KEY: ' ', ANTHROPIC_API_KEY: '' }, []],
    ])('키가 없거나 공백뿐인 AI는 available에 없다 (%j)', (values, available) => {
        Object.assign(properties.values, values)

        expect(send('GET').data).toEqual({ enabled: true, provider: null, available })
    })

    it('AI를 고르면 그 속성만 저장하고 기록한다', () => {
        expect(send('PUT', { provider: 'claude' }))
            .toEqual({ status: 200, data: { enabled: true, provider: 'claude', available: ['gemini', 'claude'] } })
        expect(send('PUT', { provider: 'gemini' }).status).toBe(200)

        expect(properties.writes).toEqual(['SYS_SET_AI_PROVIDER', 'SYS_SET_AI_PROVIDER'])
        expect(properties.values.SYS_SET_AI_PROVIDER).toBe('gemini')
        expect(warnings()).toEqual([
            '시스템 설정 변경: 이력서를 읽는 AI 없음 → Claude',
            '시스템 설정 변경: 이력서를 읽는 AI Claude → Gemini',
        ])
    })

    it('스위치를 껐다 켜도 고른 AI가 남고, 스위치 속성만 저장한다', () => {
        properties.values.SYS_SET_AI_PROVIDER = 'claude'

        expect(send('PUT', { enabled: false }).data).toMatchObject({ enabled: false, provider: 'claude' })
        expect(send('PUT', { enabled: true }).data).toMatchObject({ enabled: true, provider: 'claude' })

        expect(properties.writes).toEqual(['SYS_SET_AI_ENABLED', 'SYS_SET_AI_ENABLED'])
        expect(warnings()).toEqual(['시스템 설정 변경: AI 기능 끔', '시스템 설정 변경: AI 기능 켬'])
    })

    it('AI나 키가 없어도 스위치를 켜고, 스위치가 꺼져 있어도 AI를 고른다', () => {
        Object.assign(properties.values, { SYS_SET_AI_ENABLED: 'off', GEMINI_API_KEY: '' })

        expect(send('PUT', { provider: 'claude' }).data).toMatchObject({ enabled: false, provider: 'claude' })
        properties.values.ANTHROPIC_API_KEY = ''
        expect(send('PUT', { enabled: true }).data).toEqual({ enabled: true, provider: 'claude', available: [] })
    })

    it.each<[Record<string, string>, unknown]>([
        [{}, { enabled: true }],
        [{ SYS_SET_AI_ENABLED: 'broken' }, { enabled: false }],
        [{ SYS_SET_AI_PROVIDER: 'claude', ANTHROPIC_API_KEY: '' }, { provider: 'claude' }],
    ])('같은 값이면 저장도 기록도 없다 (%j, %j)', (values, data) => {
        Object.assign(properties.values, values)

        expect(send('PUT', data).status).toBe(200)
        expect(properties.writes).toEqual([])
        expect(warnings()).toEqual([])
    })

    it.each([['gemini', 'GEMINI_API_KEY', 'Gemini'], ['claude', 'ANTHROPIC_API_KEY', 'Claude']])(
        '%s의 키가 없으면 바꿀 수 없다', (provider, keyProperty, name) => {
            properties.values[keyProperty] = '  '

            expect(send('PUT', { provider })).toEqual({
                status: 400,
                data: { code: 'INVALID', message: `${name} API 키가 없습니다. 스크립트 속성에 키를 먼저 넣어 주세요` },
            })
            expect(properties.writes).toEqual([])
            expect(warnings()).toEqual([])
        },
    )

    it.each<[unknown, string]>([
        [undefined, 'provider이(가) 올바르지 않습니다'],
        [{}, 'provider이(가) 올바르지 않습니다'],
        [{ provider: null }, 'provider이(가) 올바르지 않습니다'],
        [{ provider: 'openai' }, 'provider이(가) 올바르지 않습니다'],
        [{ provider: 'Claude' }, 'provider이(가) 올바르지 않습니다'],
        [{ enabled: 'on' }, 'enabled이(가) 올바르지 않습니다'],
        [{ enabled: null }, 'enabled이(가) 올바르지 않습니다'],
        [{ enabled: false, provider: 'claude' }, 'enabled와 provider 중 하나만 보내 주세요'],
    ])('값이 잘못되면(%j) 400이고 바뀌지 않는다', (data, message) => {
        expect(send('PUT', data)).toEqual({ status: 400, data: { code: 'INVALID', message } })
        expect(properties.writes).toEqual([])
    })

    it('로그 설정을 바꿔도 AI 설정은 그대로다', () => {
        Object.assign(properties.values, { SYS_SET_AI_ENABLED: 'off', SYS_SET_AI_PROVIDER: 'claude' })

        expect(serverApi({ method: 'PUT', url: '/admin/settings', data: { log_debug: true, log_info: false }, token }).status).toBe(200)

        expect(send('GET').data).toMatchObject({ enabled: false, provider: 'claude' })
        expect(properties.writes).toEqual(['SYS_SET_LOG_DEBUG', 'SYS_SET_LOG_INFO'])
    })

    it('응답과 로그에 키 값이 없다', () => {
        const responses = [send('GET'), send('PUT', { provider: 'claude' }), send('PUT', { enabled: false }), send('PUT', {})]

        const everything = JSON.stringify(responses) + consoleCalls() + JSON.stringify(savedLogs(cradle))
        expect(everything).not.toContain(GEMINI_KEY)
        expect(everything).not.toContain(CLAUDE_KEY)
    })

    it.each([['관리자가 아니면', () => login(3), 403], ['로그인하지 않으면', () => '', 401]])('%s 보거나 바꿀 수 없다', (_name, getToken, status) => {
        token = getToken()
        properties.writes.length = 0

        expect(send('GET').status).toBe(status)
        expect(send('PUT', { provider: 'claude' }).status).toBe(status)
        expect(send('PUT', { enabled: false }).status).toBe(status)
        expect(properties.writes).toEqual([])
    })
})

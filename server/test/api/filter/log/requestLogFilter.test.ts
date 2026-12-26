import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../../src/api/route/index.ts'
import { DomainError } from '../../../../src/common/errors.ts'
import { container, type Cradle } from '../../../../src/config/container.ts'
import { openRoutes } from '../../../../src/config/securityConfig.ts'
import { SystemSetting } from '../../../../src/domain/setting/entity/systemSetting.ts'
import { serverApi } from '../../../../src/main.ts'
import { createAccount, registerFakes, savedLogs } from '../../../support/fakes.ts'

/** 메뉴에 연결하지 않은 API는 일반이 부를 수 없으므로 테스트하는 동안 openRoutes에 넣는다. */
const TEST_ROUTES = ['GET /test', 'GET /test/invalid', 'GET /test/broken']

describe('requestLogFilter', () => {
    let cradle: Cradle
    let token: string

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        cradle = registerFakes(container).cradle
        token = cradle.sessionService.create(createAccount(cradle, 'fred@example.com').account_id).accessToken
        cradle.settingRepository.update(new SystemSetting({ log_debug: true, log_info: true }))
        routes['GET /test'] = () => {
            // 부를 때마다 340ms가 흐른 것처럼 만든다
            vi.advanceTimersByTime(340)
            return { status: 200, data: null }
        }
        routes['GET /test/invalid'] = () => { throw new DomainError('잘못된 값') }
        routes['GET /test/broken'] = () => { throw new TypeError('버그') }
        openRoutes.push(...TEST_ROUTES)
        vi.useFakeTimers()
    })
    afterEach(() => {
        delete routes['GET /test']
        delete routes['GET /test/invalid']
        delete routes['GET /test/broken']
        openRoutes.splice(-TEST_ROUTES.length)
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    const get = (url: string, withToken = true) => serverApi({ method: 'GET', url, token: withToken ? token : undefined })

    it('결과와 걸린 시간을 DEBUG로 남긴다', () => {
        get('/test')

        expect(savedLogs(cradle)).toEqual([['DEBUG', '200, 340ms']])
    })

    it.each([
        ['/test/invalid', true, 400],
        ['/test', false, 401],
        ['/none', true, 404],
    ])('%s의 에러 결과도 DEBUG로만 남긴다 (로그인 %s → %i)', (url, withToken, status) => {
        expect(get(url, withToken).status).toBe(status)

        expect(savedLogs(cradle)).toEqual([['DEBUG', `${status}, 0ms`]])
    })

    it('500은 ERROR 하나와 DEBUG를 남긴다', () => {
        expect(get('/test/broken').status).toBe(500)

        expect(savedLogs(cradle)).toEqual([
            ['ERROR', '예상하지 못한 오류(TypeError). 자세한 내용은 GAS 실행 기록에 있습니다'],
            ['DEBUG', '500, 0ms'],
        ])
    })

    it('DEBUG를 끄면 시트에 남기지 않는다', () => {
        cradle.settingRepository.update(new SystemSetting({ log_debug: false, log_info: true }))

        get('/test')

        expect(cradle.logSheet.read().rows).toEqual([])
    })

    it('로그를 저장하지 못해도 응답은 같다', () => {
        vi.spyOn(cradle.logSheet, 'append').mockImplementation(() => { throw new Error('탭 없음') })

        expect(get('/test')).toEqual({ status: 200, data: null })
        expect(get('/test/broken').status).toBe(500)
    })
})

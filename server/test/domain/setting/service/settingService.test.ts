import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cradle } from '../../../../src/config/container.ts'
import { createTestContainer } from '../../../support/fakes.ts'

describe('settingService', () => {
    let cradle: Cradle

    beforeEach(() => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        cradle = createTestContainer().cradle
    })
    afterEach(() => vi.restoreAllMocks())

    it('바꾸면 저장하고 바뀐 것만 WARN으로 남긴다', () => {
        expect(cradle.settingService.update({ log_debug: true, log_info: true })).toEqual({ log_debug: true, log_info: true })
        expect(cradle.settingService.find()).toEqual({ log_debug: true, log_info: true })
        cradle.settingService.update({ log_debug: false, log_info: false })

        expect(cradle.logger.take()).toMatchObject([
            { level: 'WARN', message: '시스템 설정 변경: DEBUG 로그 기록 켬' },
            { level: 'WARN', message: '시스템 설정 변경: DEBUG 로그 기록 끔, INFO 로그 기록 끔' },
        ])
    })

    it('같은 값이면 저장하지 않고 로그도 남기지 않는다', () => {
        const update = vi.spyOn(cradle.settingRepository, 'update')
        cradle.settingService.update({ log_debug: false, log_info: true })
        expect(update).not.toHaveBeenCalled()
        expect(cradle.logger.take()).toEqual([])
    })
})

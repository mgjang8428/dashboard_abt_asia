import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Logger } from '../../../src/common/logger/logger.ts'

describe('Logger', () => {
    const logger = new Logger({ now: () => new Date('2026-12-24T05:03:21Z') })
    const methods = ['log', 'info', 'warn', 'error'] as const

    beforeEach(() => methods.forEach((method) => vi.spyOn(console, method).mockImplementation(() => {})))
    afterEach(() => vi.restoreAllMocks())

    it('레벨별로 GAS 실행 기록에 남기고, 꺼내면 비운다', () => {
        logger.debug('가')
        logger.info('나')
        logger.warn('다')
        logger.error('라', 'stack')

        const created_at = '2026-12-24T14:03:21+09:00'
        expect(logger.take()).toEqual([
            { created_at, level: 'DEBUG', message: '가' }, { created_at, level: 'INFO', message: '나' },
            { created_at, level: 'WARN', message: '다' }, { created_at, level: 'ERROR', message: '라' },
        ])
        expect(logger.take()).toEqual([])
        // 자세한 내용은 GAS 실행 기록에만 남는다
        expect(methods.map((method) => vi.mocked(console[method]).mock.calls)).toEqual([[['가']], [['나']], [['다']], [['stack']]])
    })
})

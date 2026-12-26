import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfigError, ForbiddenError, LockTimeoutError, SyncError } from '../../src/common/errors.ts'
import type { SyncLogger } from '../../src/common/syncLogger.ts'
import { createTestContainer } from '../support/fakes.ts'

describe('SyncLogger', () => {
    let logger: SyncLogger

    beforeEach(() => {
        for (const method of ['log', 'info', 'warn', 'error'] as const) {
            vi.spyOn(console, method).mockImplementation(() => {})
        }
        logger = createTestContainer().cradle.syncLogger
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('레벨에 맞는 실행 기록으로 남긴다', () => {
        logger.debug('employee', '확인')
        logger.info('employee', '시작')
        logger.warn('employee', 'name은 필수입니다', '26510')
        logger.error('employee', '중단')

        expect(console.log).toHaveBeenCalledExactlyOnceWith('[employee] 확인')
        expect(console.info).toHaveBeenCalledExactlyOnceWith('[employee] 시작')
        expect(console.warn).toHaveBeenCalledExactlyOnceWith('[employee] (26510) name은 필수입니다')
        expect(console.error).toHaveBeenCalledExactlyOnceWith('[employee] 중단')
    })

    it('debug를 뺀 로그를 남긴 순서대로 모았다가 한 번에 꺼낸다', () => {
        logger.debug('employee', '확인')
        logger.info('employee', '시작')
        logger.warn('employee', '성명이 없습니다', '26510')
        logger.error('employee', '중단')

        expect(logger.take()).toEqual([
            { created_at: '2026-12-22T10:00:00+09:00', level: 'INFO', key: '', message: '시작' },
            { created_at: '2026-12-22T10:01:00+09:00', level: 'WARN', key: '26510', message: '성명이 없습니다' },
            { created_at: '2026-12-22T10:02:00+09:00', level: 'ERROR', key: '', message: '중단' },
        ])
        expect(logger.take()).toEqual([])
    })

    it('우리가 만든 에러만 이유를 모으고, 그 외 에러의 내용은 모으지 않는다', () => {
        logger.record('employee', new ConfigError('탭이 없습니다'))
        logger.record('employee', new LockTimeoutError())
        logger.record('employee', new ForbiddenError('관리자만 사용할 수 있습니다'))
        logger.record('employee', new Error('비밀 값 jane@example.com'))

        expect(logger.take().map(({ message }) => message)).toEqual([
            '탭이 없습니다', '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요', '관리자만 사용할 수 있습니다', '예상하지 못한 에러',
        ])
        expect(console.error).toHaveBeenLastCalledWith(expect.stringContaining('[employee] Error: 비밀 값 jane@example.com'))
    })

    it('SyncError는 type에 맞는 레벨과 키로 남긴다', () => {
        logger.record('employee', new SyncError('employee', 'WARN', 'name은 필수입니다', '26510'))
        expect(console.warn).toHaveBeenCalledExactlyOnceWith('[employee] (26510) name은 필수입니다')
        expect(console.error).not.toHaveBeenCalled()

        logger.record('employee', new SyncError('employee', 'ERROR', '탭이 없습니다'))
        expect(console.error).toHaveBeenCalledExactlyOnceWith('[employee] 탭이 없습니다')
    })

    it('그 외 에러는 ERROR로 남긴다', () => {
        logger.record('employee', new Error('예상하지 못한 에러'))

        expect(console.error).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^\[employee\] Error: 예상하지 못한 에러\n\s+at /))
    })
})

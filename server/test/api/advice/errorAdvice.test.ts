import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleError } from '../../../src/api/advice/errorAdvice.ts'
import { DomainError, ForbiddenError, NotFoundError, UnauthenticatedError } from '../../../src/common/errors.ts'

describe('handleError', () => {
    afterEach(() => vi.restoreAllMocks())

    it.each([
        [new DomainError('메일이 비어 있습니다'), 400, 'INVALID', '메일이 비어 있습니다'],
        [new UnauthenticatedError(), 401, 'UNAUTHENTICATED', '다시 로그인해 주세요'],
        [new ForbiddenError('등록되지 않은 계정입니다'), 403, 'FORBIDDEN', '등록되지 않은 계정입니다'],
        [new NotFoundError('없는 API입니다'), 404, 'NOT_FOUND', '없는 API입니다'],
    ])('%s → %i', (error, status, code, message) => {
        expect(handleError(error)).toEqual({ status, data: { code, message } })
    })

    it.each([new Error('시트 ID abc를 열 수 없습니다'), '문자열 에러 abc'])(
        '예상하지 못한 에러는 500이고, 내용은 로그에만 남긴다',
        (error) => {
            const log = vi.spyOn(console, 'error').mockImplementation(() => {})

            expect(handleError(error)).toEqual({
                status: 500,
                data: { code: 'INTERNAL', message: '서버 오류가 발생했습니다' },
            })
            expect(log).toHaveBeenCalledOnce()
            expect(log.mock.calls[0][0]).toContain('abc')
        },
    )
})

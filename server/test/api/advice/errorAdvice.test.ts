import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleError } from '../../../src/api/advice/errorAdvice.ts'
import { ConfigError, DomainError, ForbiddenError, LockTimeoutError, NotFoundError, UnauthenticatedError } from '../../../src/common/errors.ts'
import { InvalidCellError } from '../../../src/common/sheet/sheetFormat.ts'
import { container } from '../../../src/config/container.ts'
import { takeLogs } from '../../support/fakes.ts'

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

    it('잠금을 얻지 못한 에러는 다른 예상하지 못한 에러처럼 500이고 안내를 보내지 않는다', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})

        expect(handleError(new LockTimeoutError())).toEqual({
            status: 500,
            data: { code: 'INTERNAL', message: '서버 오류가 발생했습니다' },
        })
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

    it.each([
        [new ConfigError("정제 스프레드시트에 '직원' 탭이 없습니다"), "정제 스프레드시트에 '직원' 탭이 없습니다"],
        [new InvalidCellError('직원_id', 'fred@example.com'), '직원_id 값이 숫자가 아닙니다'],
        [new Error('Document secret-id is missing'), '예상하지 못한 오류(Error). 자세한 내용은 GAS 실행 기록에 있습니다'],
        [new SyntaxError('"secret-token" is not valid JSON'), '예상하지 못한 오류(SyntaxError). 자세한 내용은 GAS 실행 기록에 있습니다'],
        ['fred@example.com', '예상하지 못한 오류(string). 자세한 내용은 GAS 실행 기록에 있습니다'],
    ])('500은 값이 섞이지 않는 내용으로 ERROR를 남긴다 (%s)', (error, message) => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {})
        container.cradle.logger.take()

        handleError(error)

        expect(takeLogs(container.cradle)).toEqual([['ERROR', message]])
        // 전체 내용은 GAS 실행 기록에 남는다
        expect(log).toHaveBeenCalledWith(error instanceof Error ? error.stack : error)
    })

    it.each([new DomainError('가'), new UnauthenticatedError(), new ForbiddenError('나'), new NotFoundError('다')])(
        '%s는 로그를 남기지 않는다',
        (error) => {
            container.cradle.logger.take()

            handleError(error)

            expect(takeLogs(container.cradle)).toEqual([])
        },
    )
})

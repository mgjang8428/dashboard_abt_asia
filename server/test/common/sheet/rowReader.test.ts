import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RowReader, toInvalidRowsMessage } from '../../../src/common/sheet/rowReader.ts'
import { parseSheetTable, toNum } from '../../../src/common/sheet/sheetFormat.ts'
import { Logger } from '../../../src/common/logger/logger.ts'

describe('RowReader', () => {
    const table = parseSheetTable('직원', [['직원_id', '성명'], ['1', '가'], ['', '나'], ['abc', '다'], ['4', '라']], ['직원_id'])
    const toEntity = (record: Record<string, string>) => toNum(record.직원_id, '직원_id')

    let logger: Logger
    const createReader = () => new RowReader({ logger })

    beforeEach(() => { logger = new Logger({ now: () => new Date('2026-12-22T01:00:00Z') }) })
    beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}))
    afterEach(() => vi.restoreAllMocks())

    it('읽을 수 없는 행은 건너뛰고 시트의 위치를 알려 준다', () => {
        expect(createReader().read(table, toEntity)).toEqual({
            entities: [1, 4],
            invalidRows: [
                { sheetName: '직원', rowNumber: 3, column: '직원_id', record: { 직원_id: '', 성명: '나' } },
                { sheetName: '직원', rowNumber: 4, column: '직원_id', record: { 직원_id: 'abc', 성명: '다' } },
            ],
        })
    })

    it('여러 번 읽어도 행마다 한 번만, 위치만 로그에 남긴다', () => {
        const reader = createReader()
        reader.read(table, toEntity)
        reader.read(table, toEntity)

        expect(vi.mocked(console.warn).mock.calls).toEqual([
            ["'직원' 탭 3행을 건너뜁니다: 직원_id 값이 숫자가 아닙니다"], ["'직원' 탭 4행을 건너뜁니다: 직원_id 값이 숫자가 아닙니다"],
        ])
    })

    it('시트에는 한 번만 적는 WARN으로 남긴다', () => {
        createReader().read(table, toEntity)

        expect(logger.take()).toMatchObject([
            { level: 'WARN', once: true, message: "'직원' 탭 3행을 건너뜁니다: 직원_id 값이 숫자가 아닙니다" },
            { level: 'WARN', once: true, message: "'직원' 탭 4행을 건너뜁니다: 직원_id 값이 숫자가 아닙니다" },
        ])
    })

    it('다른 에러는 숨기지 않는다', () => {
        expect(() => createReader().read(table, () => { throw new TypeError('버그') })).toThrow('버그')
    })

    it('안내에 고칠 행과 열을 모두 적는다', () => {
        const { invalidRows } = createReader().read(table, toEntity)

        expect(toInvalidRowsMessage(invalidRows)).toContain('3행의 직원_id, 4행의 직원_id')
    })
})

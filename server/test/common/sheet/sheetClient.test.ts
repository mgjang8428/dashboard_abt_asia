import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleSheetClient } from '../../../src/common/sheet/sheetClient.ts'

describe('GoogleSheetClient', () => {
    let grid: unknown[][]
    let maxRows: number
    /** 읽은 범위 [행, 열, 행 수, 열 수]. */
    let reads: number[][]
    let client: GoogleSheetClient

    beforeEach(() => {
        grid = [['메모', '날짜', '순번', '로그'], ['a', '2026-12-22', '1', '[1]'], ['', '', '', ''], ['b', '2026-12-23', '1', '[2]'], ['c', '2026-12-23', '2', '[3]']]
        maxRows = 6
        reads = []
        const sheet = {
            getLastRow: () => grid.findLastIndex((row) => row.some((cell) => cell !== '')) + 1,
            getLastColumn: () => 4,
            getMaxRows: () => maxRows,
            insertRowsAfter: (_after: number, count: number) => { maxRows += count },
            deleteRow: (row: number) => { grid.splice(row - 1, 1) },
            getRange: (row: number, column: number, rowCount: number, columnCount: number) => {
                const range = {
                    getValues: () => {
                        reads.push([row, column, rowCount, columnCount])
                        return Array.from({ length: rowCount }, (_, y) =>
                            Array.from({ length: columnCount }, (_, x) => grid[row - 1 + y]?.[column - 1 + x] ?? ''))
                    },
                    setNumberFormat: () => range,
                    setValues: (values: string[][]) => values.forEach((cells, y) => cells.forEach((cell, x) => {
                        grid[row - 1 + y] ??= ['', '', '', '']
                        grid[row - 1 + y][column - 1 + x] = cell
                    })),
                }
                return range
            },
        }
        vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
        vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sheet }) })
        client = new GoogleSheetClient('시스템_로그', ['날짜', '순번', '로그'])
    })
    afterEach(() => vi.unstubAllGlobals())

    it('고른 열만 읽고, 빈 행을 빼도 행 번호가 맞는다', () => {
        expect(client.readColumns(['날짜', '순번'])).toEqual([
            { rowNumber: 2, record: { 날짜: '2026-12-22', 순번: '1' } },
            { rowNumber: 4, record: { 날짜: '2026-12-23', 순번: '1' } },
            { rowNumber: 5, record: { 날짜: '2026-12-23', 순번: '2' } },
        ])
        // 헤더를 빼면 로그 열(4)을 읽지 않는다
        expect(reads).toEqual([[1, 1, 1, 4], [1, 2, 5, 2]])
    })

    it('고른 행만 읽는다', () => {
        expect(client.readRows([5, 3])).toEqual([{ rowNumber: 5, record: { 메모: 'c', 날짜: '2026-12-23', 순번: '2', 로그: '[3]' } }])
        expect(client.readRows([])).toEqual([])
    })

    it('맨 아래에 새 행을 쓰고, 빈 행이 모자라면 늘린다', () => {
        client.append({ 날짜: '2026-12-24', 순번: '1', 로그: '[]' })
        expect(grid[5]).toEqual(['', '2026-12-24', '1', '[]'])
        expect(maxRows).toBe(106)
    })

    it('행 번호로 덮어쓰고, 모르는 열은 그대로 둔다', () => {
        client.updateRow(4, { 날짜: '2026-12-23', 순번: '1', 로그: '[9]' })
        expect(grid[3]).toEqual(['b', '2026-12-23', '1', '[9]'])
    })

    it('여러 행을 지워도 다른 행을 지우지 않는다', () => {
        client.deleteRows([4, 5])
        expect(grid.map((row) => row[0])).toEqual(['메모', 'a', ''])
    })

    it('필요한 헤더가 없으면 쓰거나 읽지 않고 에러를 낸다', () => {
        grid[0][3] = '기록'
        const before = structuredClone(grid)
        const actions = [() => client.append({}), () => client.readColumns(['날짜']), () => client.readRows([2]), () => client.updateRow(2, {})]
        actions.forEach((action) => expect(action).toThrow("'시스템_로그' 탭에 헤더가 없습니다: 로그"))
        expect(grid).toEqual(before)
    })
})

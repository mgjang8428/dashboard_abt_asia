import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleSheetClient } from '../../../src/common/sheet/sheetClient.ts'

describe('GoogleSheetClient', () => {
    let grid: unknown[][]
    let maxRows: number
    /** 읽은 범위 [행, 열, 행 수, 열 수]. */
    let reads: number[][]
    /** 한 번에 지운 [시작 행, 행 수]. */
    let deletes: number[][]
    let client: GoogleSheetClient

    beforeEach(() => {
        grid = [['메모', '날짜', '순번', '로그'], ['a', '2026-12-22', '1', '[1]'], ['', '', '', ''], ['b', '2026-12-23', '1', '[2]'], ['c', '2026-12-23', '2', '[3]']]
        maxRows = 6
        reads = []
        deletes = []
        const sheet = {
            getLastRow: () => grid.findLastIndex((row) => row.some((cell) => cell !== '')) + 1,
            getLastColumn: () => 4,
            getMaxRows: () => maxRows,
            insertRowsAfter: (_after: number, count: number) => { maxRows += count },
            deleteRow: (row: number) => { grid.splice(row - 1, 1) },
            deleteRows: (row: number, count: number) => {
                // 실제 시트처럼 헤더 아래의 행을 모두 지우려 하면 에러를 낸다
                if (count >= maxRows - 1) {
                    throw new Error('고정되지 않은 행을 모두 삭제할 수는 없습니다')
                }
                grid.splice(row - 1, count)
                maxRows -= count
                deletes.push([row, count])
            },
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

    it('헤더만 남기고 내용이 있는 마지막 행까지 한 번에 지운다', () => {
        // 빈 행, 날짜가 빈 행, 읽을 수 없는 행도 지운다
        grid.push(['', '', '', '메모'])
        maxRows = 8
        expect(client.deleteAllRows()).toBe(5)
        expect(grid).toEqual([['메모', '날짜', '순번', '로그']])
        expect(deletes).toEqual([[2, 5]])
        expect(maxRows).toBe(3)
    })

    it('아래에 빈 행이 없으면 하나 늘린 뒤 지우고, 이어서 쓸 수 있다', () => {
        maxRows = 5
        expect(client.deleteAllRows()).toBe(4)
        expect(maxRows).toBe(2)
        client.append({ 날짜: '2026-12-24', 순번: '1', 로그: '[]' })
        expect(grid).toEqual([['메모', '날짜', '순번', '로그'], ['', '2026-12-24', '1', '[]']])
    })

    it('지울 행이 없으면 아무것도 하지 않고 0을 반환한다', () => {
        grid.splice(1)
        maxRows = 1
        expect(client.deleteAllRows()).toBe(0)
        expect(deletes).toEqual([])
        expect(maxRows).toBe(1)
    })

    it('필요한 헤더가 없으면 쓰거나 읽지 않고 에러를 낸다', () => {
        grid[0][3] = '기록'
        const before = structuredClone(grid)
        const actions = [() => client.append({}), () => client.readColumns(['날짜']), () => client.readRows([2]), () => client.updateRow(2, {}), () => client.deleteAllRows()]
        actions.forEach((action) => expect(action).toThrow("'시스템_로그' 탭에 헤더가 없습니다: 로그"))
        expect(grid).toEqual(before)
    })
})

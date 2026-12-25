import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfigError } from '../../../src/common/errors.ts'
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
            getDataRange: () => ({ getValues: () => grid.map((row) => [...row]) }),
            insertRowsAfter: (_after: number, count: number) => { maxRows += count },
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

    /** 헤더와 데이터 행 n0..n{count-1}. 아래에 빈 행 하나를 둔다. */
    const fill = (count: number) => {
        grid = [grid[0], ...Array.from({ length: count }, (_, index) => [`n${index + 2}`, '2026-12-23', String(index), '[]'])]
        maxRows = grid.length + 1
    }
    const remaining = () => grid.slice(1).map((row) => row[0]).filter((name) => name !== '')

    it('이어진 행은 한 번에 지우고, 떨어진 행은 아래 묶음부터 지정한 행만 지운다', () => {
        fill(10)
        const counts: number[] = []

        client.deleteRows([3, 4, 5, 8, 10, 11], (count) => counts.push(count))

        expect(deletes).toEqual([[10, 2], [8, 1], [3, 3]])
        expect(counts).toEqual([2, 1, 3])
        expect(remaining()).toEqual(['n2', 'n6', 'n7', 'n9'])
    })

    it('순서가 섞이고 겹친 행 번호도 한 번씩만 지운다', () => {
        fill(5)

        client.deleteRows([5, 3, 4, 3, 5])

        expect(deletes).toEqual([[3, 3]])
        expect(remaining()).toEqual(['n2', 'n6'])
    })

    it('빈 행이 없는 시트에서 데이터 행을 모두 지워도 헤더가 남고 에러가 나지 않는다', () => {
        fill(3)
        maxRows = 4

        client.deleteRows([2, 3, 4])

        expect(deletes).toEqual([[2, 3]])
        expect(grid).toEqual([['메모', '날짜', '순번', '로그']])
        expect(maxRows).toBe(2)
    })

    it('사이에 빈 행이 있어 나눠 지우며 데이터 행을 모두 지워도 헤더가 남고 에러가 나지 않는다', () => {
        maxRows = 5

        client.deleteRows([2, 4, 5])

        expect(deletes).toEqual([[4, 2], [2, 1]])
        expect(grid).toEqual([['메모', '날짜', '순번', '로그'], ['', '', '', '']])
        expect(maxRows).toBe(2)
    })

    it('키로 지울 때도 이어진 행은 한 번에 지운다', () => {
        fill(5)

        client.delete('순번', ['1', '2', '4'])

        expect(deletes).toEqual([[6, 1], [3, 2]])
        expect(remaining()).toEqual(['n2', 'n5'])
    })

    it('지울 행 번호가 없으면 시트를 바꾸지 않는다', () => {
        client.deleteRows([])

        expect(deletes).toEqual([])
        expect(maxRows).toBe(6)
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

describe('GoogleSheetClient 일괄 추가·수정', () => {
    /** 셀마다 값, 수식, 서식을 둔다. */
    interface Cell { value: unknown, formula: string, format: string }
    let sheets: Record<string, Cell[][]>
    let maxRows: number
    /** 시트를 부른 순서. `탭 메서드`. */
    let calls: string[]
    let client: GoogleSheetClient

    const cell = (value: unknown, format = '@', formula = ''): Cell => ({ value, formula, format })
    const toCells = (rows: unknown[][]) => rows.map((row) => row.map((value) => cell(value)))
    const values = (name = '직원') => sheets[name].map((row) => row.map((item) => item.value))

    function fakeSheet(name: string) {
        const grid = sheets[name]
        const lastRow = () => grid.findLastIndex((row) => row.some((item) => item.value !== '')) + 1
        const getRange = (row: number, column: number, rowCount = 1, columnCount = 1) => {
            if (row + rowCount - 1 > maxRows) {
                throw new Error('범위를 벗어났습니다')
            }
            const at = (y: number, x: number) => (grid[row - 1 + y] ??= grid[0].map(() => cell('', '')))[column - 1 + x]
            const get = <T>(method: string, pick: (item: Cell) => T) => () => {
                calls.push(`${name} ${method}`)
                return Array.from({ length: rowCount }, (_, y) => Array.from({ length: columnCount }, (_, x) => pick(at(y, x))))
            }
            const set = (method: string, apply: (item: Cell, y: number, x: number) => void) => {
                calls.push(`${name} ${method}`)
                for (let y = 0; y < rowCount; y += 1) {
                    for (let x = 0; x < columnCount; x += 1) {
                        apply(at(y, x), y, x)
                    }
                }
                return range
            }
            const range = {
                getValues: get('getValues', (item) => item.value),
                getFormulas: get('getFormulas', (item) => item.formula),
                getNumberFormats: get('getNumberFormats', (item) => item.format),
                setNumberFormat: (format: string) => set('setNumberFormat', (item) => { item.format = format }),
                setNumberFormats: (formats: string[][]) => set('setNumberFormats', (item, y, x) => { item.format = formats[y][x] }),
                setValues: (next: unknown[][]) => set('setValues', (item, y, x) => {
                    const value = next[y][x]
                    item.formula = typeof value === 'string' && value.startsWith('=') && item.format !== '@' ? value : ''
                    // 수식의 계산 결과는 그대로라고 본다
                    item.value = item.formula === '' ? value : item.value
                }),
            }
            return range
        }
        return {
            getLastRow: lastRow,
            getLastColumn: () => grid[0].length,
            getMaxRows: () => maxRows,
            insertRowsAfter: (_after: number, count: number) => {
                calls.push(`${name} insertRowsAfter`)
                maxRows += count
            },
            getDataRange: () => getRange(1, 1, lastRow(), grid[0].length),
            getRange,
        }
    }

    beforeEach(() => {
        sheets = {
            직원: toCells([['직원_id', '성명', '메모', '입사일'], ['1', '가', '메모1', '2020-01-02'], ['abc', '나', '메모2', ''], ['3', '다', '메모3', '']]),
            sequences: toCells([['table', 'last_num'], ['직원', '5']]),
        }
        maxRows = 6
        calls = []
        vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
        vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: (name: string) => fakeSheet(name) }) })
        client = new GoogleSheetClient('직원', ['직원_id', '성명', '입사일'])
    })
    afterEach(() => vi.unstubAllGlobals())

    const newRecords = (count: number) => Array.from({ length: count }, (_, index) => ({ 직원_id: '', 성명: `새${index}`, 입사일: '2026-01-01' }))

    it('잘못된 번호는 빼고 last_num 다음부터 매기며, 마지막 번호를 행보다 먼저 한 번 적는다', () => {
        expect(client.insertAll('직원_id', newRecords(2)).map((record) => record.직원_id)).toEqual(['6', '7'])

        expect(values().slice(4)).toEqual([['6', '새0', '', '2026-01-01'], ['7', '새1', '', '2026-01-01']])
        expect(values('sequences')[1]).toEqual(['직원', '7'])
        expect(calls.filter((call) => call.endsWith('setValues'))).toEqual(['sequences setValues', '직원 setValues', '직원 setValues'])
        expect(sheets.직원[4].map((item) => item.format)).toEqual(['@', '@', '', '@'])
    })

    it('시트의 번호가 last_num보다 크면 그 다음부터 매긴다', () => {
        sheets.직원[3][0].value = '20'

        expect(client.insertAll('직원_id', newRecords(1))[0].직원_id).toBe('21')
    })

    it('한 번에 많은 행이어도 빈 행을 확보하고, 시트를 부르는 횟수는 행 수와 상관없다', () => {
        client.insertAll('직원_id', newRecords(1))
        const oneRow = calls.filter((call) => !call.endsWith('insertRowsAfter'))
        calls = []

        client.insertAll('직원_id', newRecords(500))

        expect(calls.filter((call) => !call.endsWith('insertRowsAfter'))).toEqual(oneRow)
        expect(sheets.직원).toHaveLength(505)
        expect(maxRows).toBeGreaterThan(505)
    })

    it('번호 없이 여러 행을 sequences를 건드리지 않고 열 묶음마다 한 번에 쓴다', () => {
        client.appendAll(newRecords(200))

        expect(values()).toHaveLength(204)
        expect(values()[4]).toEqual(['', '새0', '', '2026-01-01'])
        expect(calls.filter((call) => call.endsWith('setValues'))).toEqual(['직원 setValues', '직원 setValues'])
        expect(values('sequences')[1]).toEqual(['직원', '5'])
        expect(maxRows).toBeGreaterThan(204)
    })

    it('빈 목록이면 시트를 부르지 않는다', () => {
        expect(client.insertAll('직원_id', [])).toEqual([])
        client.updateAll('직원_id', [])
        client.appendAll([])

        expect(calls).toEqual([])
    })

    it('여러 행을 수정하고, 모르는 열과 사이 행의 값은 그대로 둔다', () => {
        client.updateAll('직원_id', [{ 직원_id: '3', 성명: '새 다', 입사일: '2021-01-01' }, { 직원_id: '1', 성명: '새 가', 입사일: '' }])

        expect(values().slice(1)).toEqual([['1', '새 가', '메모1', ''], ['abc', '나', '메모2', ''], ['3', '새 다', '메모3', '2021-01-01']])
    })

    it('사이 행의 날짜·숫자 셀, 공백이 있는 글자, 수식은 값과 서식이 바뀌지 않는다', () => {
        const date = new Date('2020-01-01T15:00:00Z')
        sheets.직원[2] = [cell(2, '0'), cell('  나  ', 'General'), cell('메모2'), cell(date, 'yyyy. m. d')]
        sheets.직원.splice(3, 0, [cell('9'), cell('계산', 'General', '="계"&"산"'), cell(''), cell('', '')])
        const before = structuredClone(sheets.직원.slice(2, 4))

        client.updateAll('직원_id', [{ 직원_id: '1', 성명: '새 가', 입사일: '' }, { 직원_id: '3', 성명: '새 다', 입사일: '' }])

        expect(values()[2]).toEqual([2, '  나  ', '메모2', date])
        expect(sheets.직원[2].map((item) => item.format)).toEqual(['0', '@', '@', 'yyyy. m. d'])
        expect(sheets.직원[3]).toEqual(before[1])
    })

    it('수정할 때 시트를 부르는 횟수는 행 수와 상관없다', () => {
        client.updateAll('직원_id', [{ 직원_id: '1', 성명: '가', 입사일: '' }])
        const oneRow = calls
        calls = []
        sheets.직원.push(...toCells(Array.from({ length: 200 }, (_, index) => [String(100 + index), '행', '', ''])))
        maxRows = 300

        client.updateAll('직원_id', Array.from({ length: 200 }, (_, index) => ({ 직원_id: String(100 + index), 성명: '새', 입사일: '' })))

        expect(calls).toEqual(oneRow)
    })

    it('없는 행이 하나라도 있으면 아무것도 쓰지 않는다', () => {
        const before = values()

        expect(() => client.updateAll('직원_id', [{ 직원_id: '1', 성명: '새' }, { 직원_id: '99', 성명: '새' }])).toThrow('값이 같은 행이 없습니다')
        expect(values()).toEqual(before)
    })

    it.each(['03', '3.0'])('시트에 %j로 적힌 번호도 3과 같은 행으로 수정한다', (written) => {
        sheets.직원[3][0].value = written

        client.updateAll('직원_id', [{ 직원_id: '3', 성명: '새 다' }])

        expect(values()[3].slice(0, 2)).toEqual(['3', '새 다'])
    })

    it.each(['3', '03', '3.0'])('바꿀 번호와 같은 행(%j)이 둘이면 아무것도 쓰지 않고 ConfigError를 낸다', (written) => {
        sheets.직원.push(...toCells([[written, '라', '', '']]))
        const before = values()

        expect(() => client.updateAll('직원_id', [{ 직원_id: '1', 성명: '새' }, { 직원_id: '3', 성명: '새' }])).toThrow(ConfigError)
        expect(values()).toEqual(before)
        expect(calls.filter((call) => call.includes('set'))).toEqual([])
    })

    it('바꾸지 않는 번호가 겹치는 것은 수정을 막지 않는다', () => {
        sheets.직원.push(...toCells([['1', '라', '', '']]))

        client.updateAll('직원_id', [{ 직원_id: '3', 성명: '새 다' }])

        expect(values()[3][1]).toBe('새 다')
    })

    it.each([['2', '3'], ['3', '3'], ['9', '9'], ['0', '3']])('last_num %s은 가장 큰 번호보다 작을 때만 %s으로 올린다', (before, after) => {
        sheets.sequences[1][1].value = before

        client.raiseLastNum('직원_id')

        expect(values('sequences')[1]).toEqual(['직원', after])
    })

    it.each([['0'], ['3'], ['9']])('last_num %s을 남은 행의 가장 큰 번호로 바꾼다', (before) => {
        sheets.sequences[1][1].value = before

        client.resetLastNum('직원_id', [])

        expect(values('sequences')[1]).toEqual(['직원', '3'])
    })

    it('남은 행이 없으면 last_num을 0으로 바꾼다', () => {
        sheets.직원.splice(1)

        client.resetLastNum('직원_id', [])

        expect(values('sequences')[1]).toEqual(['직원', '0'])
    })

    it.each([[[2], '3'], [[7, 4], '7']])('다른 탭이 가리키는 번호 %j까지 비교해 last_num을 %s으로 바꾼다', (referenced, expected) => {
        client.resetLastNum('직원_id', referenced)

        expect(values('sequences')[1]).toEqual(['직원', expected])
    })

    it('last_num을 확인할 때는 아무것도 쓰지 않는다', () => {
        client.checkLastNum()

        expect(calls.filter((call) => call.includes('set'))).toEqual([])
    })

    it.each([
        ['행이 없으면', ['직원_계정', '5'], "'sequences' 탭에 table=직원 행이 없습니다"],
        ['last_num이 비었으면', ['직원', ''], 'last_num 값이 숫자가 아닙니다'],
        ['last_num이 숫자가 아니면', ['직원', '다섯'], 'last_num 값이 숫자가 아닙니다'],
    ])('sequences에 %s 확인에서 에러를 낸다', (_name, row, message) => {
        sheets.sequences = toCells([['table', 'last_num'], row])

        expect(() => client.checkLastNum()).toThrow(message)
        expect(calls.filter((call) => call.includes('set'))).toEqual([])
    })

    it('한 건 추가는 지금처럼 번호가 잘못된 행이 있으면 에러를 낸다', () => {
        expect(() => client.insert('직원_id', newRecords(1)[0])).toThrow('직원_id 값이 숫자가 아닙니다')
    })
})

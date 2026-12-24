import { describe, expect, it } from 'vitest'
import { cellToString, nextNum, parseSheetTable, toCellGroups, toNum } from '../../../src/common/sheet/sheetFormat.ts'

describe('parseSheetTable', () => {
    it('헤더 이름으로 값을 읽고, 시트 행 번호를 함께 준다', () => {
        const table = parseSheetTable('accounts', [
            ['account_id', 'email'],
            [1, 'a@example.com'],
            [2, 'b@example.com'],
        ], ['account_id', 'email'])

        expect(table.rows).toEqual([
            { rowNumber: 2, record: { account_id: '1', email: 'a@example.com' } },
            { rowNumber: 3, record: { account_id: '2', email: 'b@example.com' } },
        ])
    })

    it('헤더 순서가 바뀌어도 올바르게 읽는다', () => {
        const table = parseSheetTable('accounts', [
            ['email', 'sub', 'account_id'],
            ['a@example.com', '', 7],
        ], ['account_id', 'email', 'sub'])

        expect(table.rows[0].record).toEqual({ account_id: '7', email: 'a@example.com', sub: '' })
    })

    it('필요한 헤더가 없으면 빠진 헤더 이름을 모두 에러에 담는다', () => {
        expect(() => parseSheetTable('users', [['user_num', 'name']], ['user_num', 'name', 'team', 'part']))
            .toThrow("'users' 탭에 헤더가 없습니다: team, part")
    })

    it('빈 시트도 헤더 확인을 한다', () => {
        expect(() => parseSheetTable('accounts', [], ['account_id'])).toThrow('account_id')
    })

    it('헤더와 값의 앞뒤 공백을 지우고, 헤더보다 짧은 행의 나머지 값은 빈 문자열이다', () => {
        const table = parseSheetTable('accounts', [
            [' account_id ', 'email ', 'sub'],
            [1, ' a@example.com '],
        ], ['account_id', 'email', 'sub'])

        expect(table.rows[0].record).toEqual({ account_id: '1', email: 'a@example.com', sub: '' })
    })

    it('자모가 나뉜 한글 헤더도 같은 이름으로 읽는다', () => {
        const table = parseSheetTable('직원', [['직원_id'.normalize('NFD')], ['1']], ['직원_id'])

        expect(table.headers).toEqual(['직원_id'])
        expect(table.rows[0].record).toEqual({ 직원_id: '1' })
    })

    it('모든 값이 빈 행은 건너뛴다', () => {
        const table = parseSheetTable('accounts', [
            ['account_id', 'email'],
            ['', ''],
            [3, 'c@example.com'],
        ], ['account_id', 'email'])

        expect(table.rows).toEqual([{ rowNumber: 3, record: { account_id: '3', email: 'c@example.com' } }])
    })
})

describe('toCellGroups', () => {
    it('시트의 헤더 순서대로 값을 놓는다', () => {
        expect(toCellGroups(['sub', 'account_id', 'email'], { account_id: '1', email: 'a@example.com', sub: 'x' }))
            .toEqual([{ column: 1, values: ['x', '1', 'a@example.com'] }])
    })

    it('record에 없는 열은 빼고, 그 앞뒤를 나눠 묶는다', () => {
        expect(toCellGroups(['memo', 'sub', 'account_id', '', 'email'], { account_id: '1', email: 'a@example.com', sub: '' }))
            .toEqual([
                { column: 2, values: ['', '1'] },
                { column: 5, values: ['a@example.com'] },
            ])
    })
})

describe('cellToString', () => {
    it('null, 숫자, 날짜를 문자열로 바꾼다', () => {
        expect(cellToString(null)).toBe('')
        expect(cellToString(12)).toBe('12')
        expect(cellToString(new Date('2026-12-22T01:00:00Z'))).toBe('2026-12-22T10:00:00+09:00')
    })
})

describe('toNum', () => {
    // Number('')는 0이라, 빈 번호가 0번으로 읽히지 않는지 확인한다
    it.each(['', 'abc', '1.5'])("정수가 아닌 값 '%s'은 열 이름을 담아 에러를 낸다", (value) => {
        expect(() => toNum(value, 'account_id')).toThrow('account_id 값이 숫자가 아닙니다')
    })
})

describe('nextNum', () => {
    const headers = ['account_id', 'deleted_at']

    it('행이 없으면 1이다', () => {
        expect(nextNum(parseSheetTable('accounts', [headers], headers), 'account_id', 0)).toBe(1)
    })

    it('순서와 상관없이 삭제된 행까지 포함한 최대 번호 + 1이다', () => {
        const values = [headers, ['2', ''], ['7', '2026-12-22T10:00:00+09:00'], ['3', '']]

        expect(nextNum(parseSheetTable('accounts', values, headers), 'account_id', 0)).toBe(8)
    })

    it('마지막으로 매긴 번호가 더 크면 그 번호 + 1이다(행을 직접 지워도 번호를 재사용하지 않음)', () => {
        const values = [headers, ['2', '']]

        expect(nextNum(parseSheetTable('accounts', values, headers), 'account_id', 7)).toBe(8)
        expect(nextNum(parseSheetTable('accounts', values, headers), 'account_id', 1)).toBe(3)
    })

    it('번호가 숫자가 아닌 행이 있으면 에러를 낸다', () => {
        const values = [headers, ['abc', '']]

        expect(() => nextNum(parseSheetTable('accounts', values, headers), 'account_id', 0)).toThrow('account_id')
    })
})

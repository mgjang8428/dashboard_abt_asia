import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleRawSheetClient } from '../../../src/common/sheet/rawSheetClient.ts'
import { ConfigError } from '../../../src/common/errors.ts'

describe('GoogleRawSheetClient', () => {
    let properties: Record<string, string>
    let grid: unknown[][]
    let reads: number
    let openedId: string
    const client = new GoogleRawSheetClient()
    const read = () => client.read('TAB_PROPERTY', ['사번', '입사일'])

    beforeEach(() => {
        properties = { RAW_DATA_SHEETS: 'raw-id', TAB_PROPERTY: '명부' }
        grid = [
            ['주민번호', '입사일', '사번'.normalize('NFD')],
            ['비밀 1', '2020. 1. 2', ' 00123 '],
            ['', '', ''],
            ['비밀 2', '', ''],
        ]
        reads = 0
        vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: (name: string) => properties[name] ?? null }) })
        vi.stubGlobal('SpreadsheetApp', {
            openById: (id: string) => {
                openedId = id
                return {
                    // 쓰기 메서드가 없는 가짜라 쓰려고 하면 실패한다
                    getSheetByName: (name: string) => name === '명부'
                        ? { getDataRange: () => ({ getValues: () => { reads += 1; return grid } }) }
                        : null,
                }
            },
        })
    })
    afterEach(() => vi.unstubAllGlobals())

    it('헤더 이름으로 찾아 고른 열의 값만 한 번에 읽고, 모든 열이 빈 행만 뺀다', () => {
        expect(read()).toEqual({
            sheetName: '명부',
            headers: ['사번', '입사일'],
            rows: [
                { rowNumber: 2, record: { 사번: '00123', 입사일: '2020. 1. 2' } },
                { rowNumber: 4, record: { 사번: '', 입사일: '' } },
            ],
        })
        expect([openedId, reads]).toEqual(['raw-id', 1])
    })

    // Asia/Seoul 자정인 날짜 셀. 1988년 여름은 서머타임이라 UTC+10
    it.each([
        ['2024-03-01T00:00:00+09:00', '2024-03-01'],
        ['2023-12-31T15:00:00Z', '2024-01-01'],
        ['1988-06-01T00:00:00+10:00', '1988-06-01'],
        ['1987-12-01T00:00:00+09:00', '1987-12-01'],
    ])('날짜 셀 %s은 하루 밀리지 않고 %s가 된다', (value, expected) => {
        grid[1][1] = new Date(value)

        expect(read().rows[0].record.입사일).toBe(expected)
    })

    it.each([
        ['RAW_DATA_SHEETS', '스크립트 속성 RAW_DATA_SHEETS가 없습니다'],
        ['TAB_PROPERTY', '스크립트 속성 TAB_PROPERTY가 없습니다'],
    ])('%s 속성이 없으면 ConfigError', (name, message) => {
        delete properties[name]

        expect(read).toThrow(new ConfigError(message))
    })

    it('탭이나 헤더가 없으면 ConfigError이고 시트 ID는 적지 않는다', () => {
        grid[0] = ['주민번호']
        expect(read).toThrow(new ConfigError("'명부' 탭에 헤더가 없습니다: 사번, 입사일"))
        grid = []
        expect(read).toThrow(ConfigError)

        properties.TAB_PROPERTY = '없는 탭'
        expect(read).toThrow(new ConfigError("RAW 스프레드시트에 '없는 탭' 탭이 없습니다"))
    })
})

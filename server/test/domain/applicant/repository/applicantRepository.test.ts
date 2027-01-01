import { asFunction } from 'awilix/browser'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfigError } from '../../../../src/common/errors.ts'
import { GoogleSheetClient } from '../../../../src/common/sheet/sheetClient.ts'
import { APPLICANT_COLUMNS, APPLICANT_HEADERS } from '../../../../src/domain/applicant/repository/mapper/applicantMapper.ts'
import { createTestContainer } from '../../../support/fakes.ts'

/** 실제 GoogleSheetClient로 `지원자` 탭을 읽고 쓴다. */
function setUp(headers: string[]) {
    const values: Record<string, string> = { 지원자_id: '1', 태그: '일본어', 원래_지원자_id: '12', 전화번호: '010-1234-5678' }
    const grid: unknown[][] = [headers, headers.map((header) => values[header] ?? '')]
    const sheet = {
        getLastRow: () => grid.length,
        getLastColumn: () => headers.length,
        getDataRange: () => ({ getValues: () => grid.map((row) => [...row]) }),
        getRange: (row: number, column: number, rowCount: number, columnCount: number) => {
            const range = {
                getValues: () => grid.slice(row - 1, row - 1 + rowCount).map((cells) => cells.slice(column - 1, column - 1 + columnCount)),
                setNumberFormat: () => range,
                setValues: ([cells]: string[][]) => grid[row - 1].splice(column - 1, cells.length, ...cells),
            }
            return range
        },
    }
    vi.stubGlobal('PropertiesService', { getScriptProperties: () => ({ getProperty: () => 'id' }) })
    vi.stubGlobal('SpreadsheetApp', { openById: () => ({ getSheetByName: () => sheet }) })
    const container = createTestContainer()
    container.register({ applicantSheet: asFunction(() => new GoogleSheetClient('지원자', APPLICANT_HEADERS)).singleton() })
    const cell = (header: string) => grid[1][headers.indexOf(header)]
    return { repository: container.cradle.applicantRepository, cell }
}

describe('ApplicantRepository의 태그, 원래_지원자_id, 전화번호', () => {
    afterEach(() => vi.unstubAllGlobals())

    const added: string[] = [APPLICANT_COLUMNS.skills, APPLICANT_COLUMNS.source_applicant_id, APPLICANT_COLUMNS.phone]
    const others = APPLICANT_HEADERS.filter((header) => !added.includes(header))

    it.each([
        ['맨 앞', [...added, ...others]],
        ['사이', [others[0], added[2], ...others.slice(1, 5), added[0], ...others.slice(5), added[1]]],
        ['맨 뒤', [...others, ...added]],
    ])('세 열이 %s에 있어도 읽고 쓴다', (_name, headers) => {
        const { repository, cell } = setUp(headers)
        const row = repository.findRowById(1)!

        expect(row.applicant).toMatchObject({ skills: ['일본어'], source_applicant_id: 12, phone: '010-1234-5678' })

        row.applicant.phone = '010-0000-0000'
        repository.updateProfile(row, ['phone'])

        expect(added.map(cell)).toEqual(['일본어', '12', '010-0000-0000'])
    })

    it.each(added)('%s 열이 없으면 설정 에러가 난다', (missing) => {
        const { repository } = setUp(APPLICANT_HEADERS.filter((header) => header !== missing))

        // ConfigError는 errorAdvice에서 500이 된다
        expect(() => repository.findAll()).toThrow(ConfigError)
        expect(() => repository.findAll()).toThrow(missing)
    })
})

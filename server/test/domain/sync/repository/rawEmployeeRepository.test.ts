import { describe, expect, it, vi } from 'vitest'
import { createTestContainer } from '../../../support/fakes.ts'

describe('rawEmployeeRepository', () => {
    it('탭 이름 속성, 기본 탭 이름, 읽을 헤더를 넘긴다', () => {
        const { rawSheetClient, rawEmployeeRepository } = createTestContainer().cradle
        const read = vi.spyOn(rawSheetClient, 'read').mockReturnValue({ sheetName: '', headers: [], rows: [] })

        rawEmployeeRepository.findAll()
        rawEmployeeRepository.findAllRetired()

        expect(read.mock.calls.map(([tab, headers]) => [tab.sheetNameProperty, tab.defaultSheetName, headers.length])).toEqual([
            ['RAW_EMPLOYEE_SHEET', '인사_명부', 11], ['RAW_RETIRED_EMPLOYEE_SHEET', '인사_퇴사자명부', 1],
        ])
    })
})

import { describe, expect, it } from 'vitest'
import { asValue } from 'awilix/browser'
import { createTestContainer } from '../../../support/fakes.ts'

describe('syncRunService', () => {
    const startedAt = Date.parse('2026-12-22T10:00:00+09:00')

    it.each([
        [6 * 60_000 - 1000, 'RUNNING'],
        [6 * 60_000, 'INTERRUPTED'],
        [7 * 60_000, 'INTERRUPTED'],
    ])('시작하고 %ims가 지난 RUNNING은 %s이고, 시트의 값은 고치지 않는다', (elapsed, result) => {
        const container = createTestContainer()
        let now = startedAt
        container.register({ now: asValue(() => new Date(now)) })
        const { syncRunService, syncRunSheet } = container.cradle
        syncRunService.start('employee')

        now = startedAt + elapsed

        expect(syncRunService.findRecent()[0]).toMatchObject({ result, finished_at: '' })
        expect(syncRunService.findLast('employee').last_run).toMatchObject({ result })
        expect(syncRunSheet.read().rows[0].record.결과).toBe('RUNNING')
    })

    it('번호가 잘못된 행이 있어도 다음 번호로 시작한다', () => {
        const { syncRunService, syncRunSheet } = createTestContainer().cradle
        syncRunService.start('employee')
        syncRunSheet.append({ ...syncRunSheet.read().rows[0].record, 실행_id: 'x' })

        expect(syncRunService.start('employee').run_id).toBe(2)
        expect(syncRunService.findRecent().map((run) => run.run_id)).toEqual([2, 1])
    })
})

import { describe, expect, it, vi } from 'vitest'
import { MetricValue } from '../../../../src/domain/dashboard/entity/metricValue.ts'
import { createTestContainer } from '../../../support/fakes.ts'

const COMPANIES = ['에이비티아시아', '에이비티제주', '비무버', '비커스랩', '코스토리', '코스토리 서울지점', '1440롱제비티']

function setUp() {
    const { cradle } = createTestContainer()
    return { cradle, service: cradle.metricService }
}

describe('metricService.findAll', () => {
    it('총 인원, 법인별 인원, 입사, 퇴사 순서로 네 개다', () => {
        expect(setUp().service.findAll()).toEqual([
            { metric_id: 'headcount_total', name: '총 인원' },
            { metric_id: 'headcount_by_company', name: '법인별 인원' },
            { metric_id: 'hires', name: '입사' },
            { metric_id: 'leavers', name: '퇴사' },
        ])
    })

    it('모든 지표에 쓰는 데이터가 있다', () => {
        const { service } = setUp()

        for (const { metric_id } of service.findAll()) {
            expect(service.findData(metric_id)!.base_month, metric_id).toBe('2026-11')
            expect(service.findData(metric_id)!.total, metric_id).toBeGreaterThan(0)
        }
    })
})

describe('metricService.findData', () => {
    it.each([
        ['headcount_total', '총 인원', 'TOTAL', 100],
        ['headcount_by_company', '법인별 인원', 'BY_CATEGORY', 100],
        ['hires', '입사', 'BY_CATEGORY', 5],
        ['leavers', '퇴사', 'BY_CATEGORY', 3],
    ])('%s의 합계, 단위, 기준월, 예시 여부를 준다', (metricId, name, display, total) => {
        expect(setUp().service.findData(metricId)).toEqual(
            { name, unit: '명', display, base_month: '2026-11', is_sample: true, total, rows: expect.any(Array) })
    })

    it.each([
        ['headcount_by_company', [30, 20, 15, 5, 10, 8, 12]],
        ['hires', [3, 1, 0, 1, 0, 0, 0]],
        ['leavers', [2, 0, 1, 0, 0, 0, 0]],
    ])('%s은 법인 7개를 순서대로 주고 0명도 넣는다', (metricId, numbers) => {
        expect(setUp().service.findData(metricId)!.rows).toEqual(
            numbers.map((value, index) => ({ category: COMPANIES[index], value })))
    })

    it('총 인원의 rows는 빈 배열이다', () => {
        expect(setUp().service.findData('headcount_total')!.rows).toEqual([])
    })

    it('법인별 인원 값을 바꾸면 총 인원도 그만큼 바뀐다', () => {
        const { cradle, service } = setUp()
        const { values, is_sample } = cradle.metricValueRepository.findAll()
        const [first, ...rest] = values
        vi.spyOn(cradle.metricValueRepository, 'findAll').mockReturnValue({
            values: [new MetricValue({ ...first, value: first.value + 7 }), ...rest],
            is_sample,
        })

        expect(service.findData('headcount_total')!.total).toBe(107)
        expect(service.findData('headcount_by_company')!.total).toBe(107)
    })

    it.each(['', 'labor_cost', '총 인원'])('목록에 없는 코드 %j는 null이다', (metricId) => {
        expect(setUp().service.findData(metricId)).toBeNull()
    })
})

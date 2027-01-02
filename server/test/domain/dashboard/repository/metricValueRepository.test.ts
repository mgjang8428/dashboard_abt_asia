import { describe, expect, it } from 'vitest'
import { MetricValueRepository } from '../../../../src/domain/dashboard/repository/metricValueRepository.ts'

describe('metricValueRepository.findAll', () => {
    const { values, is_sample } = new MetricValueRepository().findAll()

    it('기준월 2026-11의 예시 데이터 21행이다', () => {
        expect(is_sample).toBe(true)
        expect(values).toHaveLength(21)
        expect(values.every((value) => value.base_month === '2026-11')).toBe(true)
    })

    it('법인 7개 × 지표명 3개의 숫자가 명세의 표와 같다', () => {
        const companies = ['에이비티아시아', '에이비티제주', '비무버', '비커스랩', '코스토리', '코스토리 서울지점', '1440롱제비티']
        const expected = {
            '법인별 인원': [30, 20, 15, 5, 10, 8, 12],
            '입사': [3, 1, 0, 1, 0, 0, 0],
            '퇴사': [2, 0, 1, 0, 0, 0, 0],
        }

        expect(values.map(({ metric_name, category, value }) => [metric_name, category, value])).toEqual(
            Object.entries(expected).flatMap(([metricName, numbers]) =>
                numbers.map((value, index) => [metricName, companies[index], value])))
    })

    it('총 인원이라는 지표명의 행은 없다', () => {
        expect(values.filter((value) => value.metric_name === '총 인원')).toEqual([])
    })
})

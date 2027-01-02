import { MetricValue } from '../entity/metricValue.ts'

/** 지표 숫자의 행들과 예시 데이터인지 여부. */
export interface MetricValueSet {
    values: MetricValue[]
    is_sample: boolean
}

const BASE_MONTH = '2026-11'

// 실제 인원과 상관없는 예시 숫자: 법인, 법인별 인원, 입사, 퇴사
const SAMPLE_ROWS: readonly (readonly [string, number, number, number])[] = [
    ['에이비티아시아', 30, 3, 2],
    ['에이비티제주', 20, 1, 0],
    ['비무버', 15, 0, 1],
    ['비커스랩', 5, 1, 0],
    ['코스토리', 10, 0, 0],
    ['코스토리 서울지점', 8, 0, 0],
    ['1440롱제비티', 12, 0, 0],
]

const SAMPLE_METRIC_NAMES = ['법인별 인원', '입사', '퇴사']

/** 지표 숫자를 가져오는 곳. 지금은 코드에 적은 예시 데이터를 준다. 실제 계산으로 바꿀 때 여기를 고친다. */
export class MetricValueRepository {
    findAll(): MetricValueSet {
        const values = SAMPLE_METRIC_NAMES.flatMap((metricName, index) =>
            SAMPLE_ROWS.map(([category, ...numbers]) => new MetricValue({
                base_month: BASE_MONTH,
                metric_name: metricName,
                category,
                value: numbers[index],
            })))
        return { values, is_sample: true }
    }
}

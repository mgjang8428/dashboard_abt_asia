import type { Fields } from '../../../common/fields.ts'

/** TOTAL은 큰 숫자 하나, BY_CATEGORY는 구분별 숫자와 합계로 보여준다. */
export type MetricDisplay = 'TOTAL' | 'BY_CATEGORY'

/** 칸에서 고를 수 있는 지표 하나. */
export class Metric {
    /** 시트에 저장하는 코드. 이름을 바꿔도 이것은 그대로 둔다. */
    readonly metric_id: string
    readonly name: string
    readonly unit: string
    readonly display: MetricDisplay
    /** 숫자를 가져올 데이터의 지표명. */
    readonly metric_name: string

    constructor(fields: Fields<Metric>) {
        this.metric_id = fields.metric_id
        this.name = fields.name
        this.unit = fields.unit
        this.display = fields.display
        this.metric_name = fields.metric_name
    }
}

/** 지표 목록. 지표는 여기서만 추가하거나 빼고, 이 순서대로 보여준다. */
export const METRICS: readonly Metric[] = [
    // 총 인원은 따로 적은 숫자 없이 법인별 인원을 모두 더한다
    new Metric({ metric_id: 'headcount_total', name: '총 인원', unit: '명', display: 'TOTAL', metric_name: '법인별 인원' }),
    new Metric({ metric_id: 'headcount_by_company', name: '법인별 인원', unit: '명', display: 'BY_CATEGORY', metric_name: '법인별 인원' }),
    new Metric({ metric_id: 'hires', name: '입사', unit: '명', display: 'BY_CATEGORY', metric_name: '입사' }),
    new Metric({ metric_id: 'leavers', name: '퇴사', unit: '명', display: 'BY_CATEGORY', metric_name: '퇴사' }),
]

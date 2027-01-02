import type { Fields } from '../../../common/fields.ts'

/** 지표 숫자 한 행: 기준월, 지표명, 구분, 값. */
export class MetricValue {
    /** 예: 2026-11 */
    readonly base_month: string
    readonly metric_name: string
    /** 구분. 지금은 법인 이름이다. */
    readonly category: string
    readonly value: number

    constructor(fields: Fields<MetricValue>) {
        this.base_month = fields.base_month
        this.metric_name = fields.metric_name
        this.category = fields.category
        this.value = fields.value
    }
}

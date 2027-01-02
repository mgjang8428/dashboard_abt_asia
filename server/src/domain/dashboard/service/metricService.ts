import { toMetricDataResult, toMetricResult, type MetricDataResult, type MetricResult } from '../dto/metricDto.ts'
import { METRICS } from '../entity/metric.ts'
import type { MetricValueRepository } from '../repository/metricValueRepository.ts'

export interface MetricServiceDeps {
    metricValueRepository: MetricValueRepository
}

/** 지표 목록과 지표별 숫자를 준다. */
export class MetricService {
    private readonly metricValueRepository: MetricValueRepository

    constructor({ metricValueRepository }: MetricServiceDeps) {
        this.metricValueRepository = metricValueRepository
    }

    /** 고를 수 있는 지표를 보여줄 순서대로 반환한다. */
    findAll(): MetricResult[] {
        return METRICS.map(toMetricResult)
    }

    /** 코드로 지표의 숫자와 합계를 만든다. 목록에 없는 코드면 null. */
    findData(metricId: string): MetricDataResult | null {
        const metric = METRICS.find((item) => item.metric_id === metricId)
        if (!metric) {
            return null
        }
        const { values, is_sample } = this.metricValueRepository.findAll()
        const used = values.filter((value) => value.metric_name === metric.metric_name)
        const total = used.reduce((sum, { value }) => sum + value, 0)
        return toMetricDataResult(metric, used, total, is_sample)
    }
}

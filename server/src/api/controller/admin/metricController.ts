import { container } from '../../../config/container.ts'
import { toMetricListResponse } from '../../dto/admin/metricDto.ts'
import type { Handler } from '../../types.ts'

/** 칸에서 고를 수 있는 지표 목록. */
export const getMetrics: Handler = () => {
    return { status: 200, data: toMetricListResponse(container.cradle.metricService.findAll()) }
}

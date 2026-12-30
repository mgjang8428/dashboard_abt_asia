import { container } from '../../config/container.ts'
import { toWidgetListResponse } from '../dto/dashboardDto.ts'
import type { Handler } from '../types.ts'

/** 대시보드의 칸 목록. */
export const getWidgets: Handler = () => {
    return { status: 200, data: toWidgetListResponse(container.cradle.widgetService.findAll()) }
}

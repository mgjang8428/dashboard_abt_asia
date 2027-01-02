import * as metricController from '../../controller/admin/metricController.ts'
import type { Routes } from '../../types.ts'

export const metricRoutes: Routes = {
    'GET /admin/dashboard/metrics': metricController.getMetrics,
}

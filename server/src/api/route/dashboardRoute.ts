import * as dashboardController from '../controller/dashboardController.ts'
import type { Routes } from '../types.ts'

export const dashboardRoutes: Routes = {
    'GET /dashboard/widgets': dashboardController.getWidgets,
}

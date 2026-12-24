import * as logController from '../../controller/admin/logController.ts'
import type { Routes } from '../../types.ts'

export const logRoutes: Routes = {
    'GET /admin/logs/dates': logController.getDates,
    'GET /admin/logs': logController.getByDate,
    'DELETE /admin/logs': logController.remove,
    'DELETE /admin/logs/all': logController.removeAll,
}

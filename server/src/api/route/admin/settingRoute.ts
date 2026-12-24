import * as settingController from '../../controller/admin/settingController.ts'
import type { Routes } from '../../types.ts'

export const settingRoutes: Routes = {
    'GET /admin/settings': settingController.get,
    'PUT /admin/settings': settingController.update,
}

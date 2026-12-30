import * as widgetController from '../../controller/admin/widgetController.ts'
import type { Routes } from '../../types.ts'

export const widgetRoutes: Routes = {
    'POST /admin/dashboard/widgets': widgetController.create,
    'PUT /admin/dashboard/widgets': widgetController.update,
    'DELETE /admin/dashboard/widgets': widgetController.remove,
}

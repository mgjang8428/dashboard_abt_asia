import * as menuAccessController from '../../controller/admin/menuAccessController.ts'
import type { Routes } from '../../types.ts'

export const menuAccessRoutes: Routes = {
    'GET /admin/menu-access': menuAccessController.get,
    'PUT /admin/menu-access': menuAccessController.update,
}

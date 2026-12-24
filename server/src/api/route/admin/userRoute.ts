import * as userController from '../../controller/admin/userController.ts'
import type { Routes } from '../../types.ts'

export const userRoutes: Routes = {
    'GET /admin/users': userController.getAll,
    'PUT /admin/users/status': userController.changeStatus,
    'PUT /admin/users/role': userController.changeRole,
}

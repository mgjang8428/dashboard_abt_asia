import * as userController from '../../controller/admin/userController.ts'
import type { Routes } from '../../types.ts'

export const userRoutes: Routes = {
    'POST /admin/users': userController.create,
    'GET /admin/users': userController.getAll,
    'GET /admin/users/deleted': userController.getDeleted,
    'PUT /admin/users': userController.update,
    'PUT /admin/users/status': userController.changeStatus,
    'PUT /admin/users/role': userController.changeRole,
    'DELETE /admin/users': userController.remove,
}

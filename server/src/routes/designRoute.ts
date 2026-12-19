import * as designController from '../controllers/designController.ts'
import type { Routes } from '../types.ts'

export const designRoutes: Routes = {
    'GET /design': designController.list,
    'POST /design': designController.create,
    'PUT /design': designController.update,
    'DELETE /design': designController.remove,
}

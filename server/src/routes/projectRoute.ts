import * as projectController from '../controllers/projectController.ts'
import type { Routes } from '../types.ts'

export const projectRoutes: Routes = {
    'GET /projects': projectController.list,
    'POST /projects': projectController.create,
}

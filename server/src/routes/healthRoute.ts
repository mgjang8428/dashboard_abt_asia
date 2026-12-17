import * as healthController from '../controllers/healthController.ts'
import type { Routes } from '../types.ts'

export const healthRoutes: Routes = {
    'GET /health': healthController.check,
}

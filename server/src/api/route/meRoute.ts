import * as meController from '../controller/meController.ts'
import type { Routes } from '../types.ts'

export const meRoutes: Routes = {
    'GET /me': meController.get,
}

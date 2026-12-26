import * as syncController from '../../controller/admin/syncController.ts'
import type { Routes } from '../../types.ts'

export const syncRoutes: Routes = {
    'POST /admin/syncs': syncController.start,
    'GET /admin/syncs': syncController.getRecent,
    'GET /admin/syncs/logs': syncController.getLogs,
    'GET /admin/syncs/status': syncController.getStatus,
    'GET /admin/syncs/reset': syncController.getResetPreview,
    'POST /admin/syncs/reset': syncController.reset,
}

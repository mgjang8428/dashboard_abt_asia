import * as postingController from '../../controller/admin/postingController.ts'
import type { Routes } from '../../types.ts'

export const postingRoutes: Routes = {
    'PUT /admin/postings/body': postingController.updateBody,
}

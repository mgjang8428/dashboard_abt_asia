import * as feedbackController from '../controllers/feedbackController.ts'
import type { Routes } from '../types.ts'

export const feedbackRoutes: Routes = {
    'GET /feedback': feedbackController.list,
    'POST /feedback': feedbackController.create,
    'DELETE /feedback': feedbackController.remove,
}

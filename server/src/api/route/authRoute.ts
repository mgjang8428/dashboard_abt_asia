import * as authController from '../controller/authController.ts'
import type { Routes } from '../types.ts'

export const authRoutes: Routes = {
    'GET /auth/url': authController.getUrl,
    'POST /auth/login': authController.login,
    'POST /auth/refresh': authController.refresh,
    'POST /auth/logout': authController.logout,
}

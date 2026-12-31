import type { Routes } from '../types.ts'
import { applicantRoutes } from './admin/applicantRoute.ts'
import { invitationRoutes } from './admin/invitationRoute.ts'
import { logRoutes } from './admin/logRoute.ts'
import { menuAccessRoutes } from './admin/menuAccessRoute.ts'
import { postingRoutes as adminPostingRoutes } from './admin/postingRoute.ts'
import { settingRoutes } from './admin/settingRoute.ts'
import { syncRoutes } from './admin/syncRoute.ts'
import { userRoutes } from './admin/userRoute.ts'
import { authRoutes } from './authRoute.ts'
import { meRoutes } from './meRoute.ts'
import { postingRoutes } from './postingRoute.ts'

/** 모든 API의 경로와 controller. 로그인 없이 열어 둘 API는 config/securityConfig.ts에도 적는다. */
export const routes: Routes = {
    ...authRoutes,
    ...meRoutes,
    ...postingRoutes,
    ...adminPostingRoutes,
    ...userRoutes,
    ...applicantRoutes,
    ...invitationRoutes,
    ...logRoutes,
    ...settingRoutes,
    ...menuAccessRoutes,
    ...syncRoutes,
}

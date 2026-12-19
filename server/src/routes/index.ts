import type { Routes } from '../types.ts'
import { healthRoutes } from './healthRoute.ts'
import { feedbackRoutes } from './feedbackRoute.ts'
import { designRoutes } from './designRoute.ts'

export const routes: Routes = {
    ...healthRoutes,
    ...feedbackRoutes,
    ...designRoutes,
}

import type { Routes } from '../types.ts'
import { healthRoutes } from './healthRoute.ts'
import { projectRoutes } from './projectRoute.ts'

export const routes: Routes = {
    ...healthRoutes,
    ...projectRoutes,
}

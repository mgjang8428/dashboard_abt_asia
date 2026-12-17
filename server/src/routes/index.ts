import type { Routes } from '../types.ts'
import { healthRoutes } from './healthRoute.ts'

export const routes: Routes = {
    ...healthRoutes,
}

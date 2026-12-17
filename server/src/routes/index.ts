import type { Routes } from '../types.ts'
import { healthRoutes } from './health.ts'

export const routes: Routes = {
    ...healthRoutes,
}

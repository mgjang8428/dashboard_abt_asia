import type { Routes } from '../types.ts'

export const healthRoutes: Routes = {
    'GET /health': () => ({ status: 200, data: 'OK' }),
}

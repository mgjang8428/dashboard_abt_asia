import * as healthService from '../services/healthService.ts'
import type { Handler } from '../types.ts'

export const check: Handler = () => {
    return { status: 200, data: healthService.getHealth() }
}

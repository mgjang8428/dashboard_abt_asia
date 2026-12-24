import { adminFilter } from '../api/filter/auth/adminFilter.ts'
import { authFilter } from '../api/filter/auth/authFilter.ts'
import type { Filter } from '../api/types.ts'

/** 로그인 없이 쓸 수 있는 API. 여기에 없는 API는 모두 로그인이 필요하다. */
export const anonymousRoutes: string[] = [
    'GET /auth/url',
    'POST /auth/login',
    'POST /auth/refresh',
]

/** 로그인이 필요한 API에 적용하는 필터. 앞에 있는 것부터 실행한다. */
export const secureFilters: Filter[] = [authFilter, adminFilter]

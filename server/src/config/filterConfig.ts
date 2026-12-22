import type { FilterConfig } from '../filter/filterChain.ts'
import { routes } from '../route/index.ts'
import { anonymousRoutes, secureFilters } from './securityConfig.ts'

/** 필터 체인 설정. 모든 API에 적용할 필터는 commonFilters에 넣는다. */
export const filterConfig: FilterConfig = {
    commonFilters: [],
    secureFilters,
    anonymousRoutes,
    routes,
}

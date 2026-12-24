import type { FilterConfig } from '../api/filter/filterChain.ts'
import { requestLogFilter } from '../api/filter/log/requestLogFilter.ts'
import { routes } from '../api/route/index.ts'
import { container } from './container.ts'
import { anonymousRoutes, secureFilters } from './securityConfig.ts'

/** 필터 체인 설정. 모든 API에 적용할 필터는 commonFilters에 넣는다. */
export const filterConfig: FilterConfig = {
    commonFilters: [requestLogFilter],
    secureFilters,
    anonymousRoutes,
    routes,
    // 요청을 처리하는 동안 모인 로그를 한 번에 저장한다
    onFinish: ({ method, url }) => container.cradle.systemLogService.save(`${method} ${url}`),
}

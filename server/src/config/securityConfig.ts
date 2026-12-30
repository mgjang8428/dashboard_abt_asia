import { adminFilter } from '../api/filter/auth/adminFilter.ts'
import { authFilter } from '../api/filter/auth/authFilter.ts'
import { createMenuFilter } from '../api/filter/auth/menuFilter.ts'
import type { Filter } from '../api/types.ts'
import type { Menu } from '../domain/setting/entity/menuAccess.ts'

/** 로그인 없이 쓸 수 있는 API. 여기에 없는 API는 모두 로그인이 필요하다. */
export const anonymousRoutes: string[] = [
    'GET /auth/url',
    'POST /auth/login',
    'POST /auth/refresh',
]

/**
 * 메뉴에 연결한 API. 관리자가 아니면 그 메뉴가 켜져 있어야 쓸 수 있다.
 * /admin/ 밖에 API를 만들면 menuRoutes나 openRoutes에 적는다. 적지 않으면 관리자만 쓸 수 있다.
 */
export const menuRoutes: Record<string, Menu> = {
    'GET /postings': 'recruit',
    'GET /postings/board': 'recruit',
    'GET /postings/boards': 'recruit',
    'GET /postings/body': 'recruit',
    'GET /dashboard/widgets': 'dashboard',
}

/** 메뉴와 상관없이 로그인하면 쓸 수 있는 API. */
export const openRoutes: string[] = [
    'GET /me',
    'POST /auth/logout',
]

/** 로그인이 필요한 API에 적용하는 필터. 앞에 있는 것부터 실행한다. */
export const secureFilters: Filter[] = [authFilter, adminFilter, createMenuFilter(menuRoutes, openRoutes)]

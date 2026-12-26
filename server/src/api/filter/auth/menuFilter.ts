import { ForbiddenError } from '../../../common/errors.ts'
import { container } from '../../../config/container.ts'
import { MENU_LABELS, type Menu } from '../../../domain/setting/entity/menuAccess.ts'
import type { Filter } from '../../types.ts'

/**
 * 관리자가 아니면 openRoutes의 API와, 켜진 메뉴에 연결한 menuRoutes의 API만 쓸 수 있다. 어디에도 없는 API는 거부한다.
 * 인증 필터와 관리자 필터(/admin/) 뒤에 실행한다.
 */
export function createMenuFilter(menuRoutes: Record<string, Menu>, openRoutes: string[]): Filter {
    return (request, context, next) => {
        const account = context.account!
        // 라우트를 찾을 때와 같은 문자열로 비교한다
        const route = `${request.method} ${request.url}`
        if (account.is_admin || openRoutes.includes(route)) {
            return next()
        }

        // __proto__, constructor처럼 물려받은 이름은 목록에 없는 것으로 본다
        const menu = Object.hasOwn(menuRoutes, route) ? menuRoutes[route] : undefined
        if (menu === undefined || !container.cradle.menuAccessService.canView(account, menu)) {
            container.cradle.logger.warn(`메뉴 접근 거부: ${menu === undefined ? '연결된 메뉴 없음' : MENU_LABELS[menu]}`)
            throw new ForbiddenError('이 메뉴를 볼 권한이 없습니다')
        }
        return next()
    }
}

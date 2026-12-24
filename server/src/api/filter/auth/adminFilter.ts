import { ForbiddenError } from '../../../common/errors.ts'
import { container } from '../../../config/container.ts'
import type { Filter } from '../../types.ts'

const ADMIN_PREFIX = '/admin/'

/** /admin/으로 시작하는 API는 관리자만 쓸 수 있다. 인증 필터가 계정을 담은 뒤에 실행한다. */
export const adminFilter: Filter = (request, context, next) => {
    // 라우트를 찾을 때처럼 문자열로 바꿔 비교한다. 문자열이 아닌 url로 검사를 피하지 못하게 한다
    if (String(request.url).startsWith(ADMIN_PREFIX) && !context.account?.is_admin) {
        container.cradle.logger.warn('관리자 API 접근 거부')
        throw new ForbiddenError('관리자만 사용할 수 있습니다')
    }
    return next()
}

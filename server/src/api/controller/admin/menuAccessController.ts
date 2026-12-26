import { container } from '../../../config/container.ts'
import { parseUpdateMenuAccessRequest, toMenuAccessResponse } from '../../dto/admin/menuAccessDto.ts'
import type { Handler } from '../../types.ts'

/** 권한별로 켜진 메뉴를 돌려준다. */
export const get: Handler = () => ({ status: 200, data: toMenuAccessResponse(container.cradle.menuAccessService.findAll()) })

/** 권한의 메뉴 하나를 켜거나 끄고, 바뀐 전체를 돌려준다. */
export const update: Handler = (request) => {
    const results = container.cradle.menuAccessService.update(parseUpdateMenuAccessRequest(request))
    return { status: 200, data: toMenuAccessResponse(results) }
}

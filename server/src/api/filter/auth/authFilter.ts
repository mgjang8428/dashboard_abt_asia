import { UnauthenticatedError } from '../../../common/errors.ts'
import { container } from '../../../config/container.ts'
import type { Filter } from '../../types.ts'

/** AccessToken으로 계정을 찾아 context에 담는다. 찾지 못하면 controller로 넘기지 않는다. */
export const authFilter: Filter = (request, context, next) => {
    const { token } = request
    const account = typeof token === 'string' ? container.cradle.sessionService.findAccount(token) : null
    if (!account) {
        throw new UnauthenticatedError()
    }
    context.account = account
    return next()
}

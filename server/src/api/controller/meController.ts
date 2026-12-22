import { container } from '../../config/container.ts'
import type { User } from '../../domain/user/entity/user.ts'
import type { Handler } from '../types.ts'

/** 로그인한 사람의 메일과 사용자 정보를 돌려준다. 연결된 사용자가 없으면 user는 null이다. */
export const get: Handler = (_request, context) => {
    // secure API라서 인증 필터가 계정을 담아 둔다
    const account = context.account!
    const user = container.cradle.userService.findByAccountNum(account.account_num!)
    return { status: 200, data: { email: account.email, user: user && toUserData(user) } }
}

/** 화면에 필요한 값만 담는다. */
function toUserData({ name, english_name, corporation, team, part, position }: User) {
    return { name, english_name, corporation, team, part, position }
}

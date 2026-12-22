import type { AccountResult } from '../../domain/account/dto/accountDto.ts'
import type { UserResult } from '../../domain/user/dto/userDto.ts'

export interface MeResponse {
    email: string
    /** 계정에 연결된 사용자가 없으면 null. */
    user: {
        name: string
        english_name: string
        corporation: string
        team: string
        part: string
        position: string
    } | null
}

/** 화면에 필요한 값만 담는다. 번호, sub, 사번은 보내지 않는다. */
export function toMeResponse(account: AccountResult, user: UserResult | null): MeResponse {
    return {
        email: account.email,
        user: user && {
            name: user.name,
            english_name: user.english_name,
            corporation: user.corporation,
            team: user.team,
            part: user.part,
            position: user.position,
        },
    }
}

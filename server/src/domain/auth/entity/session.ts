import { formatDateTime } from '../../../common/dateTime.ts'
import type { Fields } from '../../../common/fields.ts'

/** 로그인을 유지하는 시간. 갱신해도 늘어나지 않는다. */
const SESSION_MS = 12 * 60 * 60 * 1000

/** 교체한 뒤에도 바로 전 비밀 값을 받아 주는 시간. */
const GRACE_MS = 60 * 1000

/** 로그인 한 번. RefreshToken(`<세션 키>.<비밀 값>`)의 해시를 담는다. */
export class Session {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly session_num: number | null
    readonly account_num: number
    /** 세션 키의 해시. 로그인하는 동안 바뀌지 않는다. */
    readonly session_key: string
    /** 지금 비밀 값의 해시. */
    token_hash: string
    /** 바로 전 비밀 값의 해시. 갱신한 적이 없으면 빈 문자열. */
    previous_hash: string
    rotated_at: string
    readonly created_at: string
    readonly expires_at: string

    constructor(fields: Fields<Session>) {
        this.session_num = fields.session_num
        this.account_num = fields.account_num
        this.session_key = fields.session_key
        this.token_hash = fields.token_hash
        this.previous_hash = fields.previous_hash
        this.rotated_at = fields.rotated_at
        this.created_at = fields.created_at
        this.expires_at = fields.expires_at
    }

    /** 저장할 새 세션을 만든다. */
    static create(accountNum: number, sessionKey: string, tokenHash: string, now: Date): Session {
        return new Session({
            session_num: null,
            account_num: accountNum,
            session_key: sessionKey,
            token_hash: tokenHash,
            previous_hash: '',
            rotated_at: '',
            created_at: formatDateTime(now),
            expires_at: formatDateTime(new Date(now.getTime() + SESSION_MS)),
        })
    }

    /** 비밀 값을 새것으로 바꾸고, 지금 값은 바로 전 값으로 남긴다. */
    rotate(tokenHash: string, now: Date): void {
        this.previous_hash = this.token_hash
        this.token_hash = tokenHash
        this.rotated_at = formatDateTime(now)
    }

    /** 갱신에 쓸 수 있는 비밀 값인지 확인한다. 바로 전 값은 교체한 지 1분 안에만 쓸 수 있다. */
    accepts(tokenHash: string, now: Date): boolean {
        if (tokenHash === this.token_hash) {
            return true
        }
        return tokenHash === this.previous_hash && now.getTime() - Date.parse(this.rotated_at) < GRACE_MS
    }

    /** 만료됐는지 확인한다. 만료 시각을 읽을 수 없으면 만료된 것으로 본다. */
    isExpired(now: Date): boolean {
        return !(now.getTime() < Date.parse(this.expires_at))
    }
}

import type { Fields } from '../../../common/fields.ts'

const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com']

/** Google이 발급한 ID 토큰의 내용. 이름은 토큰에 적힌 이름을 그대로 쓴다. */
export class IdToken {
    /** 토큰을 발급한 곳. */
    readonly iss: string
    /** 토큰을 받을 OAuth 클라이언트 ID. */
    readonly aud: string
    /** 만료 시각(초). */
    readonly exp: number
    /** Google 계정 고유 ID. */
    readonly sub: string
    readonly email: string
    readonly email_verified: boolean

    constructor(fields: Fields<IdToken>) {
        this.iss = fields.iss
        this.aud = fields.aud
        this.exp = fields.exp
        this.sub = fields.sub
        this.email = fields.email
        this.email_verified = fields.email_verified
    }

    /** 믿을 수 없는 항목의 이름을 모두 찾는다. 빈 배열이면 믿을 수 있는 토큰이다. */
    findInvalidFields(clientId: string, now: Date): string[] {
        const valid = {
            iss: GOOGLE_ISSUERS.includes(this.iss),
            aud: this.aud === clientId,
            exp: this.exp * 1000 > now.getTime(),
            sub: typeof this.sub === 'string' && this.sub !== '',
            email: typeof this.email === 'string' && this.email !== '',
            email_verified: this.email_verified === true,
        }
        return Object.entries(valid).filter(([, ok]) => !ok).map(([name]) => name)
    }
}

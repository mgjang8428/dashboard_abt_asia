/** 세션 유지 시간(초). CacheService에 저장할 수 있는 최대 시간인 6시간이다. */
const SESSION_SECONDS = 6 * 60 * 60

/** 로그인한 계정을 세션 토큰으로 기억한다. */
export interface SessionRepository {
    /** 세션을 만들고 토큰을 반환한다. */
    insert(accountNum: number): string
    /** 토큰의 계정 번호를 찾는다. 없거나 만료됐으면 null. */
    findAccountNum(token: string): number | null
    /** 세션을 지운다. 없는 토큰이면 아무것도 하지 않는다. */
    delete(token: string): void
}

/** CacheService에 저장하는 세션. 토큰 원문이 아니라 해시만 저장한다. */
export class CacheSessionRepository implements SessionRepository {
    insert(accountNum: number): string {
        const token = (Utilities.getUuid() + Utilities.getUuid()).replaceAll('-', '')
        this.cache().put(this.toKey(token), String(accountNum), SESSION_SECONDS)
        return token
    }

    findAccountNum(token: string): number | null {
        const accountNum = this.cache().get(this.toKey(token))
        return accountNum === null ? null : Number(accountNum)
    }

    delete(token: string): void {
        this.cache().remove(this.toKey(token))
    }

    private cache(): GoogleAppsScript.Cache.Cache {
        return CacheService.getScriptCache()
    }

    /** 토큰의 SHA-256 해시로 저장할 이름을 만든다. GAS의 바이트는 -128~127이라 0~255로 바꾼다. */
    private toKey(token: string): string {
        const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)
        return 'session:' + bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, '0')).join('')
    }
}

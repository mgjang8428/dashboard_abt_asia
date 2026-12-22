/** AccessToken 유지 시간(초). */
const ACCESS_TOKEN_SECONDS = 30 * 60

/** AccessToken이 가리키는 세션과 계정. */
export interface AccessTokenOwner {
    sessionNum: number
    accountNum: number
}

/** AccessToken의 해시와 주인을 기억한다. 일찍 지워질 수 있고, 그러면 갱신하면 된다. */
export interface AccessTokenRepository {
    insert(tokenHash: string, owner: AccessTokenOwner): void
    /** 없거나 만료됐으면 null. */
    find(tokenHash: string): AccessTokenOwner | null
    delete(tokenHash: string): void
}

/** CacheService에 저장하는 AccessTokenRepository. */
export class CacheAccessTokenRepository implements AccessTokenRepository {
    insert(tokenHash: string, owner: AccessTokenOwner): void {
        this.cache().put(this.toKey(tokenHash), JSON.stringify(owner), ACCESS_TOKEN_SECONDS)
    }

    find(tokenHash: string): AccessTokenOwner | null {
        const value = this.cache().get(this.toKey(tokenHash))
        return value === null ? null : JSON.parse(value) as AccessTokenOwner
    }

    delete(tokenHash: string): void {
        this.cache().remove(this.toKey(tokenHash))
    }

    private cache(): GoogleAppsScript.Cache.Cache {
        return CacheService.getScriptCache()
    }

    private toKey(tokenHash: string): string {
        return `access-token:${tokenHash}`
    }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CacheAccessTokenRepository } from '../../../../src/domain/auth/repository/accessTokenRepository.ts'

describe('CacheAccessTokenRepository', () => {
    const cache = new Map<string, string>()
    const put = vi.fn((key: string, value: string, _seconds: number) => cache.set(key, value))

    beforeEach(() => {
        cache.clear()
        vi.stubGlobal('CacheService', {
            getScriptCache: () => ({
                put,
                get: (key: string) => cache.get(key) ?? null,
                remove: (key: string) => cache.delete(key),
            }),
        })
    })

    afterEach(() => vi.unstubAllGlobals())

    it('30분 동안 저장하고, 지우면 찾을 수 없다', () => {
        const repository = new CacheAccessTokenRepository()
        const owner = { sessionNum: 3, accountNum: 7 }

        repository.insert('hash', owner)

        expect(repository.find('hash')).toEqual(owner)
        expect(repository.find('other')).toBeNull()
        expect(put.mock.lastCall?.[2]).toBe(1800)
        repository.delete('hash')
        expect(repository.find('hash')).toBeNull()
    })
})

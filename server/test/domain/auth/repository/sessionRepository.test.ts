import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CacheSessionRepository } from '../../../../src/domain/auth/repository/sessionRepository.ts'

describe('CacheSessionRepository', () => {
    const cache = new Map<string, string>()
    const put = vi.fn((key: string, value: string, _seconds: number) => cache.set(key, value))
    const repository = new CacheSessionRepository()

    beforeEach(() => {
        cache.clear()
        let count = 0
        vi.stubGlobal('CacheService', {
            getScriptCache: () => ({
                put,
                get: (key: string) => cache.get(key) ?? null,
                remove: (key: string) => cache.delete(key),
            }),
        })
        vi.stubGlobal('Utilities', {
            DigestAlgorithm: { SHA_256: 'SHA_256' },
            // 실제 해시 대신, 값마다 결과가 다르고 원문이 드러나지 않는 가짜
            computeDigest: (_algorithm: string, value: string) => [...value].map((char) => -char.charCodeAt(0)),
            getUuid: () => `00000000-0000-4000-8000-${String(count += 1).padStart(12, '0')}`,
        })
    })

    afterEach(() => vi.unstubAllGlobals())

    it('토큰으로 계정 번호를 찾고, 6시간 동안 저장한다', () => {
        const token = repository.insert(7)

        expect(repository.findAccountNum(token)).toBe(7)
        expect(put.mock.lastCall?.[2]).toBe(21_600)
    })

    it('토큰 원문을 저장하지 않는다', () => {
        const token = repository.insert(7)

        expect(cache.size).toBe(1)
        expect(JSON.stringify([...cache])).not.toContain(token)
        expect([...cache.keys()][0]).toMatch(/^session:([0-9a-f]{2})+$/)
    })

    it('지운 토큰과 없는 토큰은 null이고, 다른 세션은 남는다', () => {
        const first = repository.insert(7)
        const second = repository.insert(8)

        repository.delete(first)

        expect(first).not.toBe(second)
        expect(repository.findAccountNum(first)).toBeNull()
        expect(repository.findAccountNum('wrong')).toBeNull()
        expect(repository.findAccountNum(second)).toBe(8)
    })
})

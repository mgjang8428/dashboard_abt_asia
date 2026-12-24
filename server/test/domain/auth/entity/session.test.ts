import { describe, expect, it } from 'vitest'
import { Session } from '../../../../src/domain/auth/entity/session.ts'

describe('Session', () => {
    it('만료 시각을 읽을 수 없으면 만료된 것으로 본다', () => {
        const now = new Date('2026-12-23T01:00:00Z')
        const session = new Session({ ...Session.create(1, 'key', 'hash', now), expires_at: '' })

        expect(session.isExpired(now)).toBe(true)
    })
})

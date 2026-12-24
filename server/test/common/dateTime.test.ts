import { describe, expect, it } from 'vitest'
import { formatDateTime } from '../../src/common/dateTime.ts'

describe('formatDateTime', () => {
    it('Asia/Seoul 시각을 +09:00 형식으로 만든다', () => {
        expect(formatDateTime(new Date('2026-12-22T01:00:00Z'))).toBe('2026-12-22T10:00:00+09:00')
    })

    it('UTC 기준 전날이어도 한국 날짜로 만든다', () => {
        expect(formatDateTime(new Date('2026-12-21T15:30:05Z'))).toBe('2026-12-22T00:30:05+09:00')
    })
})

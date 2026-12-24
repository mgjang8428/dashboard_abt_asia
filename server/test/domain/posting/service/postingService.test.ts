import { describe, expect, it } from 'vitest'
import { createTestContainer, insertEmployee, insertInvitation, insertPosting } from '../../../support/fakes.ts'

describe('postingService', () => {
    it('지원자를 볼 수 있는 공고를 먼저, 그 안에서는 등록시각 최신순으로 돌려준다', () => {
        const { cradle } = createTestContainer()
        const employeeId = insertEmployee(cradle)
        insertPosting(cradle, { posting_id: 'P-1', created_at: '2026-12-01T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-2', created_at: '2026-12-02T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-3', created_at: '2026-12-03T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-4', created_at: '2026-12-04T00:00:00+09:00' })
        insertInvitation(cradle, 'P-1', employeeId)
        insertInvitation(cradle, 'P-2', employeeId)

        const postings = cradle.postingService.findAll({ is_admin: false, role_id: 3, employee_id: employeeId })

        expect(postings.map((posting) => [posting.posting_id, posting.can_view_applicants]))
            .toEqual([['P-2', true], ['P-1', true], ['P-4', false], ['P-3', false]])
    })

    it.each([
        ['javascript:alert(1)', null],
        [' ', null],
        ['', null],
        ['ftp://example.com/a', null],
        ['https://example.com/a', 'https://example.com/a'],
        ['HTTP://example.com/a', 'HTTP://example.com/a'],
    ])('링크 "%s"는 %s로 보낸다', (link, expected) => {
        const { cradle } = createTestContainer()
        insertPosting(cradle, { posting_id: 'P-1', link })

        expect(cradle.postingService.findById('P-1')?.link).toBe(expected)
    })
})

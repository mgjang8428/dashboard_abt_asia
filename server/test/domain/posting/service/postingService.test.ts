import { describe, expect, it } from 'vitest'
import { createTestContainer, insertEmployee, insertInvitation, insertPosting } from '../../../support/fakes.ts'

describe('postingService', () => {
    it.each([
        [4, [['P-4', 'NONE'], ['P-3', 'NONE'], ['P-2', 'NONE'], ['P-1', 'NONE']]],
        [2, [['P-4', 'NONE'], ['P-3', 'NONE'], ['P-2', 'WITH_SALARY'], ['P-1', 'WITH_SALARY']]],
        [3, [['P-4', 'NONE'], ['P-3', 'NONE'], ['P-2', 'WITHOUT_SALARY'], ['P-1', 'WITHOUT_SALARY']]],
    ])('권한 %i의 목록을 등록시각 최신순으로 돌려주고, 초대와 상관없이 모든 공고를 담는다', (roleId, expected) => {
        const { cradle } = createTestContainer()
        const employeeId = insertEmployee(cradle)
        insertPosting(cradle, { posting_id: 'P-1', created_at: '2026-12-01T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-2', created_at: '2026-12-02T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-3', created_at: '2026-12-03T00:00:00+09:00' })
        insertPosting(cradle, { posting_id: 'P-4', created_at: '2026-12-04T00:00:00+09:00' })
        insertInvitation(cradle, 'P-1', employeeId)
        insertInvitation(cradle, 'P-2', employeeId)

        const postings = cradle.postingService.findAll({ is_admin: false, role_id: roleId, employee_id: employeeId })

        expect(postings.map((posting) => [posting.posting_id, posting.view_scope])).toEqual(expected)
    })

    it.each([
        ['진행', 'OPEN'],
        ['진행'.normalize('NFD'), 'OPEN'],
        ['마감', 'CLOSED'],
        ['마감'.normalize('NFD'), 'CLOSED'],
        ['작성중', 'OTHER'],
        ['', 'OTHER'],
    ])('상태 "%s"는 %s로 구분한다', (status, expected) => {
        const { cradle } = createTestContainer()
        insertPosting(cradle, { posting_id: 'P-1', status })

        expect(cradle.postingService.findAll({ is_admin: true, role_id: 1, employee_id: 1 })[0].status_group).toBe(expected)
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

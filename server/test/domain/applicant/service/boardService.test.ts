import { describe, expect, it } from 'vitest'
import { ForbiddenError } from '../../../../src/common/errors.ts'
import { createTestContainer, insertInvitation, insertPosting } from '../../../support/fakes.ts'

describe('boardService.findBoard', () => {
    // 메뉴 필터를 거치지 않고 service를 직접 불러, service도 막는지 확인한다
    it.each([4, 99])('모르는 권한 %i은 초대가 있어도, 공고가 없어도 ForbiddenError다', (roleId) => {
        const { cradle } = createTestContainer()
        insertPosting(cradle, { posting_id: 'P-1', status: '진행' })
        insertInvitation(cradle, 'P-1', 7)
        insertInvitation(cradle, 'P-없음', 7)
        const find = (posting_id: string) =>
            () => cradle.boardService.findBoard({ posting_id, is_admin: false, role_id: roleId, employee_id: 7 })

        expect(find('P-1')).toThrow(ForbiddenError)
        expect(find('P-없음')).toThrow(ForbiddenError)
    })
})

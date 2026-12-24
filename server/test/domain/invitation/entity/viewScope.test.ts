import { describe, expect, it } from 'vitest'
import { decideViewScope, isInvitableRole } from '../../../../src/domain/invitation/entity/viewScope.ts'

describe('decideViewScope', () => {
    it.each([
        ['관리자', true, 1, 'FULL', 'FULL'],
        ['C레벨', false, 2, 'WITH_SALARY', 'NONE'],
        ['면접관', false, 3, 'WITHOUT_SALARY', 'NONE'],
        ['일반', false, 4, 'WITHOUT_SALARY', 'NONE'],
        ['모르는 번호', false, 99, 'NONE', 'NONE'],
    ])('%s의 범위를 초대 여부에 따라 정한다', (_name, isAdmin, roleId, invited, notInvited) => {
        expect(decideViewScope(isAdmin, roleId, true)).toBe(invited)
        expect(decideViewScope(isAdmin, roleId, false)).toBe(notInvited)
    })

    it('C레벨, 면접관, 일반만 초대할 수 있다', () => {
        expect([1, 2, 3, 4, 99].filter(isInvitableRole)).toEqual([2, 3, 4])
    })
})

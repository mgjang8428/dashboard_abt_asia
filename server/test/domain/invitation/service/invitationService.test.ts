import { describe, expect, it } from 'vitest'
import { createTestContainer, insertEmployee, insertInvitation } from '../../../support/fakes.ts'

describe('invitationService', () => {
    it('면접관은 중복 없이 이름과 메일을 담아 세고, 삭제된 직원·삭제된 초대·다른 공고의 초대는 뺀다', () => {
        const { cradle } = createTestContainer()
        const first = insertEmployee(cradle, '면접관A')
        const second = insertEmployee(cradle, '면접관B')
        const removed = insertEmployee(cradle, '퇴사자')
        const canceled = insertEmployee(cradle, '취소')
        const other = insertEmployee(cradle, '다른공고')
        cradle.employeeService.softDelete(removed)
        cradle.accountService.create({ employee_id: first, email: 'first@example.com', role_id: 3 })
        for (const employeeId of [first, second, first, removed]) {
            insertInvitation(cradle, 'P-1', employeeId)
        }
        insertInvitation(cradle, 'P-1', canceled, '2026-12-20T00:00:00+09:00')
        insertInvitation(cradle, 'P-2', other)

        expect(cradle.invitationService.findInterviewers('P-1')).toEqual([
            { invitation_id: 1, name: '면접관A', email: 'first@example.com' },
            // 계정이 없으면 메일이 빈 문자열이다
            { invitation_id: 2, name: '면접관B', email: '' },
        ])
        const boards = cradle.invitationService.findBoardInvitations(
            { is_admin: false, role_id: 3, employee_id: second, posting_ids: ['P-1', 'P-2'] })
        // 관리자가 아니면 수만 주고 이름과 메일은 주지 않는다
        expect(boards).toEqual([{ view_scope: 'WITHOUT_SALARY', interviewer_count: 2 }, { view_scope: 'NONE' }])
    })

    it('공고마다 볼 수 있는 범위를 요청한 순서대로 돌려주고, 초대를 바꾸면 바로 적용한다', () => {
        const { cradle } = createTestContainer()
        const employeeId = insertEmployee(cradle)
        insertInvitation(cradle, 'P-2', employeeId)
        const query = { is_admin: false, role_id: 3, employee_id: employeeId, posting_ids: ['P-1', 'P-2'] }

        expect(cradle.invitationService.findViewScopes(query)).toEqual(['NONE', 'WITHOUT_SALARY'])

        insertInvitation(cradle, 'P-1', employeeId)

        expect(cradle.invitationService.findViewScopes(query)).toEqual(['WITHOUT_SALARY', 'WITHOUT_SALARY'])
    })
})

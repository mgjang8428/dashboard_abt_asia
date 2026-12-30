import { DomainError } from '../../../common/errors.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { EmployeeResult } from '../../employee/dto/employeeDto.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import {
    toInterviewerResult,
    type AddInvitationCommand,
    type BoardInvitationResult,
    type CanceledInvitationResult,
    type FindViewScopeQuery,
    type InterviewerResult,
    type InvitationResetSnapshotResult,
    type ViewScope,
} from '../dto/invitationDto.ts'
import { Invitation } from '../entity/invitation.ts'
import { decideViewScope } from '../entity/viewScope.ts'
import type { InvitationRepository } from '../repository/invitationRepository.ts'

export interface InvitationServiceDeps {
    invitationRepository: InvitationRepository
    employeeService: EmployeeService
    accountService: AccountService
}

export class InvitationService {
    private readonly invitationRepository: InvitationRepository
    private readonly employeeService: EmployeeService
    private readonly accountService: AccountService

    constructor({ invitationRepository, employeeService, accountService }: InvitationServiceDeps) {
        this.invitationRepository = invitationRepository
        this.employeeService = employeeService
        this.accountService = accountService
    }

    /**
     * 초대 한 행을 만들고 초대_id를 반환한다. 이미 초대된 사람이면 쓰지 않고 null을 반환한다.
     * 번호 칸이 잘못된 행이 있으면 번호가 겹칠 수 있어 에러를 낸다. 잠금 안에서 부른다.
     */
    create(command: AddInvitationCommand, at: string): number | null {
        // 확인에 필요한 것을 한 번에 읽는다
        const { rows, invalidRows } = this.invitationRepository.findAllWithRowNumbers()
        if (invalidRows.length > 0) {
            throw new DomainError(toInvalidRowsMessage(invalidRows))
        }
        const invited = rows.some(({ invitation }) => invitation.isActive()
            && invitation.posting_id === command.posting_id && invitation.participant_id === command.participant_id)
        if (invited) {
            return null
        }
        return this.invitationRepository.insert(Invitation.create(command, at)).invitation_id
    }

    /** posting_ids와 같은 순서로, 공고마다 볼 수 있는 범위를 정한다. 시트를 다시 읽으므로 바뀐 초대가 바로 적용된다. */
    findViewScopes(query: FindViewScopeQuery): ViewScope[] {
        return this.decideViewScopes(query, this.invitationRepository.findAll())
    }

    /**
     * posting_ids와 같은 순서로, 보드에 필요한 범위, 면접관 수, 면접관 목록을 준다. 공고가 몇 개든 초대는 한 번만 읽는다.
     * 직원은 볼 수 있는 공고가 있을 때만, 계정은 전부 볼 수 있는 공고가 있을 때만 읽는다.
     */
    findBoardInvitations(query: FindViewScopeQuery): BoardInvitationResult[] {
        const invitations = this.invitationRepository.findAll()
        const scopes = this.decideViewScopes(query, invitations)
        if (scopes.every((scope) => scope === 'NONE')) {
            return scopes.map(() => ({ view_scope: 'NONE' }))
        }
        const employees = this.findEmployeesById()
        const emails = scopes.includes('FULL') ? this.findEmails() : new Map<number, string>()
        return query.posting_ids.map((postingId, index): BoardInvitationResult => {
            const scope = scopes[index]
            if (scope === 'NONE') {
                return { view_scope: scope }
            }
            const invited = this.toInvitedEmployees(postingId, invitations, employees)
            return {
                view_scope: scope,
                interviewer_count: invited.length,
                // 이름과 메일은 관리자에게만 보내고, 그 외에는 수만 센다
                ...(scope === 'FULL' && { invitations: this.toInterviewerResults(invited, emails) }),
            }
        })
    }

    /** 공고에 초대된 직원을 시트 순서대로 찾는다. 같은 사람은 한 번만 담고(첫 초대의 번호), 삭제된 직원은 뺀다. */
    findInterviewers(postingId: string): InterviewerResult[] {
        const invited = this.toInvitedEmployees(postingId, this.invitationRepository.findAll(), this.findEmployeesById())
        return this.toInterviewerResults(invited, this.findEmails())
    }

    /** 공고에 초대된 직원 번호. */
    findParticipantIds(postingId: string): number[] {
        return this.invitationRepository.findAll()
            .filter((invitation) => invitation.posting_id === postingId)
            .map((invitation) => invitation.participant_id)
    }

    /**
     * 초대를 취소한다. 하나만 지우면 계속 보이므로 같은 공고와 사람의 초대를 모두 삭제 상태로 바꾼다.
     * 이미 취소된 초대면 아무것도 쓰지 않고, 없는 번호면 에러를 낸다. 잠금 안에서 부른다.
     * 같은 번호가 다른 공고나 사람을 가리키면 누구를 취소할지 알 수 없어 에러를 낸다. 삭제된 행도 본다.
     * 화면에 남아 있던 취소된 초대를 다시 취소할 때 번호가 같은 다른 사람이 취소될 수 있기 때문이다.
     */
    softDelete(invitationId: number, at: string): CanceledInvitationResult {
        const rows = this.invitationRepository.findAllRowsWithDeleted()
        const sameId = rows.filter(({ invitation }) => invitation.invitation_id === invitationId)
        const target = sameId.find(({ invitation }) => invitation.isActive()) ?? sameId[0]
        if (!target) {
            throw new DomainError('초대가 없습니다')
        }
        const { posting_id, participant_id } = target.invitation
        if (sameId.some(({ invitation }) => invitation.posting_id !== posting_id || invitation.participant_id !== participant_id)) {
            throw new DomainError('초대_id가 겹칩니다. 시트를 확인해 주세요')
        }
        if (!target.invitation.isActive()) {
            return { posting_id, participant_id, changed: false }
        }
        for (const row of rows) {
            const { invitation } = row
            if (invitation.isActive() && invitation.posting_id === posting_id && invitation.participant_id === participant_id) {
                invitation.softDelete(at)
                this.invitationRepository.softDelete(row)
            }
        }
        return { posting_id, participant_id, changed: true }
    }

    /** 번호 칸이 잘못된 행이 있으면 고칠 위치를 알리는 에러를 낸다. 다른 탭에 쓰기 전에 확인할 때 쓴다. */
    assertAllRowsReadable(): void {
        const invalidRows = this.invitationRepository.findInvalidRows()
        if (invalidRows.length > 0) {
            throw new DomainError(toInvalidRowsMessage(invalidRows))
        }
    }

    /** 초기화가 지울 초대를 고를 수 있게 취소한 초대까지 한 번에 읽는다. 지울 때는 지우기까지 같은 잠금 안에서 부른다. */
    findAllForReset(): InvitationResetSnapshotResult {
        const { sheetName, rows, invalidRows } = this.invitationRepository.findAllWithRowNumbers()
        return {
            invitations: rows.map(({ rowNumber, invitation }) => ({
                row_number: rowNumber, participant_id: invitation.participant_id, inviter_id: invitation.inviter_id,
            })),
            invalid_places: invalidRows.map(({ rowNumber, column }) => ({ sheet_name: sheetName, row_number: rowNumber, column })),
        }
    }

    /**
     * 초기화에서만 쓴다. findAllForReset과 같은 잠금 안에서 읽은 행 번호의 초대를 시트에서 실제로 지운다.
     * 지운 수는 지울 때마다 onDeleted에 넘긴다.
     */
    deleteForReset(rowNumbers: readonly number[], onDeleted: (count: number) => void): void {
        this.invitationRepository.deleteRows(rowNumbers, onDeleted)
    }

    /** 초대를 받으면 지원자를 볼 수 있는 권한인지 확인한다. 아니면 어느 공고도 볼 수 없다. */
    canViewWhenInvited(isAdmin: boolean, roleId: number): boolean {
        return decideViewScope(isAdmin, roleId, true) !== 'NONE'
    }

    private decideViewScopes(
        { is_admin, role_id, employee_id, posting_ids }: FindViewScopeQuery, invitations: Invitation[],
    ): ViewScope[] {
        const invited = new Set(invitations
            .filter((invitation) => invitation.participant_id === employee_id)
            .map((invitation) => invitation.posting_id))
        return posting_ids.map((postingId) => decideViewScope(is_admin, role_id, invited.has(postingId)))
    }

    private findEmployeesById(): Map<number, EmployeeResult> {
        return new Map(this.employeeService.findAll().map((employee) => [employee.employee_id, employee]))
    }

    /** 직원 번호별 메일. 사람마다 조회하면 부를 때마다 탭 전체를 읽으므로 한 번에 읽는다. 계정이 여럿이면 첫 번째를 쓴다. */
    private findEmails(): Map<number, string> {
        return new Map(this.accountService.findAll().reverse().map((account) => [account.employee_id, account.email]))
    }

    private toInterviewerResults(
        invited: { invitationId: number, employee: EmployeeResult }[], emails: Map<number, string>,
    ): InterviewerResult[] {
        return invited.map(({ invitationId, employee }) =>
            toInterviewerResult(invitationId, employee, emails.get(employee.employee_id) ?? ''))
    }

    /** 공고에 초대된, 삭제되지 않은 직원과 첫 초대의 번호. */
    private toInvitedEmployees(
        postingId: string, invitations: Invitation[], employees: Map<number, EmployeeResult>,
    ): { invitationId: number, employee: EmployeeResult }[] {
        const invitationIds = new Map<number, number>()
        for (const invitation of invitations) {
            if (invitation.posting_id === postingId && !invitationIds.has(invitation.participant_id)) {
                invitationIds.set(invitation.participant_id, invitation.invitation_id!)
            }
        }
        return [...invitationIds].flatMap(([participantId, invitationId]) => {
            const employee = employees.get(participantId)
            return employee ? [{ invitationId, employee }] : []
        })
    }
}

import { DomainError } from '../../../common/errors.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { EmployeeService } from '../../employee/service/employeeService.ts'
import {
    toInterviewerResult,
    type AddInvitationCommand,
    type CanceledInvitationResult,
    type FindViewScopeQuery,
    type InterviewerResult,
    type InvitationResetSnapshotResult,
    type ViewScope,
} from '../dto/invitationDto.ts'
import { Invitation } from '../entity/invitation.ts'
import { decideViewScope, seesOnlyInvitedPostings } from '../entity/viewScope.ts'
import type { InvitationRepository } from '../repository/invitationRepository.ts'

export interface InvitationServiceDeps {
    invitationRepository: InvitationRepository
    employeeService: EmployeeService
}

export class InvitationService {
    private readonly invitationRepository: InvitationRepository
    private readonly employeeService: EmployeeService

    constructor({ invitationRepository, employeeService }: InvitationServiceDeps) {
        this.invitationRepository = invitationRepository
        this.employeeService = employeeService
    }

    /**
     * 초대 한 행을 만든다. 이미 초대된 사람이면 쓰지 않고 false를 반환한다.
     * 번호 칸이 잘못된 행이 있으면 번호가 겹칠 수 있어 에러를 낸다. 잠금 안에서 부른다.
     */
    create(command: AddInvitationCommand, at: string): boolean {
        const invalidRows = this.invitationRepository.findInvalidRows()
        if (invalidRows.length > 0) {
            throw new DomainError(toInvalidRowsMessage(invalidRows))
        }
        if (this.findParticipantIds(command.posting_id).includes(command.participant_id)) {
            return false
        }
        this.invitationRepository.insert(Invitation.create(command, at))
        return true
    }

    /** posting_ids와 같은 순서로, 공고마다 볼 수 있는 범위를 정한다. 시트를 다시 읽으므로 바뀐 초대가 바로 적용된다. */
    findViewScopes({ is_admin, role_id, employee_id, posting_ids }: FindViewScopeQuery): ViewScope[] {
        const invited = new Set(this.invitationRepository.findAll()
            .filter((invitation) => invitation.participant_id === employee_id)
            .map((invitation) => invitation.posting_id))
        return posting_ids.map((postingId) => decideViewScope(is_admin, role_id, invited.has(postingId)))
    }

    /** 공고에 초대된 직원을 시트 순서대로 찾는다. 같은 사람은 한 번만 담고(첫 초대의 번호), 삭제된 직원은 뺀다. */
    findInterviewers(postingId: string): InterviewerResult[] {
        const invitationIds = new Map<number, number>()
        for (const invitation of this.invitationRepository.findAll()) {
            if (invitation.posting_id === postingId && !invitationIds.has(invitation.participant_id)) {
                invitationIds.set(invitation.participant_id, invitation.invitation_id!)
            }
        }
        // 사람마다 조회하면 부를 때마다 탭 전체를 읽으므로 한 번에 읽는다
        const employees = new Map(this.employeeService.findAll().map((employee) => [employee.employee_id, employee]))
        return [...invitationIds].flatMap(([participantId, invitationId]) => {
            const employee = employees.get(participantId)
            return employee ? [toInterviewerResult(invitationId, employee)] : []
        })
    }

    /** 공고에 초대된 직원 번호. */
    findParticipantIds(postingId: string): number[] {
        return this.invitationRepository.findAll()
            .filter((invitation) => invitation.posting_id === postingId)
            .map((invitation) => invitation.participant_id)
    }

    /** 모든 공고에서 최근에 초대된 순서의 직원 번호. 같은 사람은 한 번만 담는다. */
    findRecentParticipantIds(): number[] {
        const latestFirst = this.invitationRepository.findAll()
            .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.invitation_id! - a.invitation_id!)
        return [...new Set(latestFirst.map((invitation) => invitation.participant_id))]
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

    /** 공고 목록에 초대받은 공고만 나오는 사람인지 확인한다. */
    listsOnlyInvited(isAdmin: boolean, roleId: number): boolean {
        return seesOnlyInvitedPostings(isAdmin, roleId)
    }

    /** 초대를 받으면 지원자를 볼 수 있는 권한인지 확인한다. 아니면 어느 공고도 볼 수 없다. */
    canViewWhenInvited(isAdmin: boolean, roleId: number): boolean {
        return decideViewScope(isAdmin, roleId, true) !== 'NONE'
    }
}

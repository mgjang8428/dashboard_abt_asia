import type { EmployeeService } from '../../employee/service/employeeService.ts'
import type { FindViewScopeQuery, ViewScope } from '../dto/invitationDto.ts'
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

    /** posting_ids와 같은 순서로, 공고마다 볼 수 있는 범위를 정한다. 시트를 다시 읽으므로 바뀐 초대가 바로 적용된다. */
    findViewScopes({ is_admin, role_id, employee_id, posting_ids }: FindViewScopeQuery): ViewScope[] {
        const invited = new Set(this.invitationRepository.findAll()
            .filter((invitation) => invitation.participant_id === employee_id)
            .map((invitation) => invitation.posting_id))
        return posting_ids.map((postingId) => decideViewScope(is_admin, role_id, invited.has(postingId)))
    }

    /** 공고에 초대된 직원의 이름. 같은 사람은 한 번만 담고, 삭제된 직원은 뺀다. */
    findInterviewerNames(postingId: string): string[] {
        const participantIds = new Set(this.invitationRepository.findAll()
            .filter((invitation) => invitation.posting_id === postingId)
            .map((invitation) => invitation.participant_id))
        // 사람마다 조회하면 부를 때마다 탭 전체를 읽으므로 한 번에 읽는다
        const names = new Map(this.employeeService.findAll().map((employee) => [employee.employee_id, employee.name]))
        return [...participantIds].flatMap((id) => names.get(id) ?? [])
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

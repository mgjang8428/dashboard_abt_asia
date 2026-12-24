import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { AccountResult } from '../../account/dto/accountDto.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { EmployeeResult } from '../../employee/dto/employeeDto.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import {
    toCandidateResult,
    toInterviewersResult,
    type CancelInvitationCommand,
    type CandidatesResult,
    type CreateInvitationCommand,
    type InterviewersResult,
} from '../dto/invitationDto.ts'
import { isInvitableRole } from '../entity/viewScope.ts'
import type { InvitationService } from './invitationService.ts'

/** 최근 초대로 보여줄 최대 인원. */
const RECENT_LIMIT = 5

export interface InterviewerServiceDeps {
    postingService: PostingService
    invitationService: InvitationService
    accountService: AccountService
    lock: Lock
    logger: Logger
    now: () => Date
}

/** 관리자가 공고에 면접관을 초대하고 취소한다. */
export class InterviewerService {
    private readonly postingService: PostingService
    private readonly invitationService: InvitationService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({ postingService, invitationService, accountService, lock, logger, now }: InterviewerServiceDeps) {
        this.postingService = postingService
        this.invitationService = invitationService
        this.accountService = accountService
        this.lock = lock
        this.logger = logger
        this.now = now
    }

    /** 공고에 초대한다. 마감 공고에도 되고, 이미 초대된 사람이면 쓰지 않고 성공으로 본다. */
    create({ posting_id, participant_id, requester_id }: CreateInvitationCommand): InterviewersResult {
        const created = this.runAsAdmin(requester_id, (requester) => {
            this.assertPostingExists(posting_id)
            if (!this.findInvitableEmployees().some((employee) => employee.employee_id === participant_id)) {
                throw new DomainError('초대할 수 없는 사람입니다')
            }
            const command = { posting_id, participant_id, inviter_id: requester.employee_id }
            return this.invitationService.create(command, formatDateTime(this.now()))
        })
        if (created) {
            this.logger.info(`면접관 초대: 공고 ${posting_id}, 직원 ${participant_id}번`)
        }
        return this.findInterviewers(posting_id)
    }

    /** 이 공고에 초대할 수 있고 아직 초대되지 않은 사람과, 그중 최근에 초대한 사람. */
    findCandidates(postingId: string): CandidatesResult {
        this.assertPostingExists(postingId)
        const invited = new Set(this.invitationService.findParticipantIds(postingId))
        const candidates = this.findInvitableEmployees()
            .filter((employee) => !invited.has(employee.employee_id))
            .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
            .map(toCandidateResult)
        const candidateIds = new Set(candidates.map((candidate) => candidate.employee_id))
        const recentIds = this.invitationService.findRecentParticipantIds()
            .filter((id) => candidateIds.has(id))
            .slice(0, RECENT_LIMIT)
        return { candidates, recent_ids: recentIds }
    }

    /** 초대를 취소한다. 행은 남기고 삭제 상태로 바꾼다. */
    softDelete({ invitation_id, requester_id }: CancelInvitationCommand): InterviewersResult {
        const { posting_id, participant_id, changed } = this.runAsAdmin(requester_id, () =>
            this.invitationService.softDelete(invitation_id, formatDateTime(this.now())))
        if (changed) {
            this.logger.info(`면접관 초대 취소: 공고 ${posting_id}, 직원 ${participant_id}번`)
        }
        return this.findInterviewers(posting_id)
    }

    private findInterviewers(postingId: string): InterviewersResult {
        return toInterviewersResult(this.invitationService.findInterviewers(postingId))
    }

    /** 직원과 계정이 삭제되지 않았고, 계정이 활성이며, 초대할 수 있는 권한인 사람. */
    private findInvitableEmployees(): EmployeeResult[] {
        return this.accountService.findAllUsers()
            .filter(({ account }) => account.status === 'ACTIVE' && isInvitableRole(account.role_id))
            .map(({ employee }) => employee)
    }

    private assertPostingExists(postingId: string): void {
        if (!this.postingService.findById(postingId)) {
            throw new DomainError('공고가 없습니다')
        }
    }

    /** 잠금 안에서 요청한 사람이 아직 활성 관리자인지 다시 확인하고 실행한다. 잠금을 기다리는 동안 권한을 잃을 수 있다. */
    private runAsAdmin<T>(requesterId: number, task: (requester: AccountResult) => T): T {
        return this.lock.run(() => {
            const requester = this.accountService.findById(requesterId)
            if (!requester || requester.status !== 'ACTIVE' || !requester.is_admin) {
                this.logger.warn('관리자 API 접근 거부')
                throw new ForbiddenError('관리자만 사용할 수 있습니다')
            }
            return task(requester)
        })
    }
}

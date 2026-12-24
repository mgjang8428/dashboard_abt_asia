import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import { toApplicantResult, type ApplicantResult, type BoardResult, type FindBoardQuery } from '../dto/applicantDto.ts'
import type { Applicant, ApplicantStage } from '../entity/applicant.ts'
import type { ApplicantRepository } from '../repository/applicantRepository.ts'

export interface ApplicantServiceDeps {
    applicantRepository: ApplicantRepository
    postingService: PostingService
    invitationService: InvitationService
    logger: Logger
    now: () => Date
}

export class ApplicantService {
    private readonly applicantRepository: ApplicantRepository
    private readonly postingService: PostingService
    private readonly invitationService: InvitationService
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({ applicantRepository, postingService, invitationService, logger, now }: ApplicantServiceDeps) {
        this.applicantRepository = applicantRepository
        this.postingService = postingService
        this.invitationService = invitationService
        this.logger = logger
        this.now = now
    }

    /** 공고 하나의 지원자 보드를 보는 사람의 범위에 맞게 만든다. 볼 수 없으면 에러를 낸다. */
    findBoard({ posting_id, is_admin, role_id, employee_id }: FindBoardQuery): BoardResult {
        // 볼 수 없는 권한에게는 공고가 있는지도 알리지 않는다
        if (!this.invitationService.canViewWhenInvited(is_admin, role_id)) {
            this.deny()
        }
        const posting = this.postingService.findById(posting_id)
        if (!posting) {
            throw new DomainError('공고가 없습니다')
        }
        const [scope] = this.invitationService.findViewScopes({ is_admin, role_id, employee_id, posting_ids: [posting_id] })
        if (scope === 'NONE') {
            this.deny()
        }

        const today = this.now()
        const applicants = this.applicantRepository.findByPostingId(posting_id)
        const staged = applicants.filter((applicant) => this.hasStage(applicant))
        return {
            posting,
            interviewers: this.invitationService.findInterviewerNames(posting_id),
            applicants: this.sortByWaiting(staged.map((applicant) => toApplicantResult(applicant, scope, today))),
            ...(scope === 'FULL' && { excluded_count: applicants.length - staged.length }),
        }
    }

    /** 단계를 알 수 있는 지원자인지 확인한다. 알 수 없으면 번호만 로그에 남긴다. */
    private hasStage(applicant: Applicant): applicant is Applicant & { stage: ApplicantStage } {
        if (applicant.stage === null) {
            this.logger.warnOnce(`지원자 ${applicant.applicant_id}번: 현재_단계 값을 알 수 없습니다`)
            return false
        }
        return true
    }

    /**
     * 며칠째가 큰 순, 같으면 지원일이 빠른 순. 며칠째가 없는 지원자는 뒤에 지원일 순으로 둔다.
     * 보내지 않는 값은 순서에도 쓰지 않아, 순서로 기간을 짐작할 수 없다.
     */
    private sortByWaiting(applicants: ApplicantResult[]): ApplicantResult[] {
        return applicants.sort((a, b) =>
            (b.days_in_stage ?? -1) - (a.days_in_stage ?? -1) || a.applied_on.localeCompare(b.applied_on))
    }

    private deny(): never {
        this.logger.warn('지원자 조회 거부')
        throw new ForbiddenError('지원자를 볼 권한이 없습니다')
    }
}

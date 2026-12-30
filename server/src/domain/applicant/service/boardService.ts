import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import type { ViewScope } from '../../invitation/dto/invitationDto.ts'
import type { FindPostingQuery, PostingResult, PostingViewResult } from '../../posting/dto/postingDto.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import {
    toApplicantResult,
    type ApplicantResult,
    type BoardResult,
    type FindBoardQuery,
    type FindBoardsQuery,
    type PostingSummaryResult,
    type StageCountsResult,
} from '../dto/applicantDto.ts'
import { BOARD_STAGES, type Applicant, type ApplicantStage } from '../entity/applicant.ts'
import type { ApplicantRepository } from '../repository/applicantRepository.ts'

/** 목록에서 공고를 놓는 상태 순서. */
const STATUS_ORDER: Record<PostingViewResult['status_group'], number> = { OPEN: 0, OTHER: 1, CLOSED: 2 }

/** 공고 하나와, 순서를 정할 때만 쓰는 값. */
interface SortablePosting {
    summary: PostingSummaryResult
    status_group: PostingViewResult['status_group']
    /** 가장 오래 멈춘 주황 카드의 며칠째. 주황 카드가 없으면 0. */
    oldest_overdue_days: number
}

export interface BoardServiceDeps {
    applicantRepository: ApplicantRepository
    postingService: PostingService
    invitationService: InvitationService
    logger: Logger
    now: () => Date
}

/** 공고 목록과 지원자 보드를 만든다. 읽기만 한다. */
export class BoardService {
    private readonly applicantRepository: ApplicantRepository
    private readonly postingService: PostingService
    private readonly invitationService: InvitationService
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({ applicantRepository, postingService, invitationService, logger, now }: BoardServiceDeps) {
        this.applicantRepository = applicantRepository
        this.postingService = postingService
        this.invitationService = invitationService
        this.logger = logger
        this.now = now
    }

    /**
     * 보는 사람의 공고 목록을 만든다. 지원자를 볼 수 있는 공고에는 인원 수와 주황 개수를 붙인다.
     * 상태(진행, 그 외, 마감), 볼 수 있는 공고, 주황 개수, 가장 오래 멈춘 주황 카드, 등록시각 순이다.
     */
    findPostings(query: FindPostingQuery): PostingSummaryResult[] {
        const postings = this.postingService.findAll(query)
        // 볼 수 있는 공고가 없으면 지원자 탭을 읽지 않는다
        const applicants = postings.some((posting) => posting.view_scope !== 'NONE')
            ? this.groupByPosting(this.applicantRepository.findAll())
            : new Map<string, Applicant[]>()
        const today = this.now()
        // 앞의 기준이 모두 같으면 postingService가 준 등록시각 최신순이 남는다
        return postings
            .map((posting) => this.summarize(posting, applicants.get(posting.posting_id) ?? [], today))
            .sort((a, b) =>
                STATUS_ORDER[a.status_group] - STATUS_ORDER[b.status_group]
                || Number(b.summary.can_view_applicants) - Number(a.summary.can_view_applicants)
                || (b.summary.overdue_count ?? 0) - (a.summary.overdue_count ?? 0)
                || b.oldest_overdue_days - a.oldest_overdue_days)
            .map(({ summary }) => summary)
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
        const [board] = this.buildBoards([posting], { is_admin, role_id, employee_id })
        if (!board) {
            this.deny()
        }
        return board
    }

    /** 보는 사람이 지원자를 볼 수 있는 모든 공고의 보드를 만든다. 마감 공고도 넣고, 볼 수 있는 공고가 없으면 빈 목록이다. */
    findBoards(query: FindBoardsQuery): BoardResult[] {
        return this.buildBoards(this.postingService.findAllWithoutScope(), query)
    }

    /**
     * 볼 수 있는 공고마다 보는 사람의 범위에 맞는 보드를 만든다. 볼 수 없는 공고는 뺀다.
     * 공고가 몇 개든 초대와 지원자를 한 번씩만 읽고, 볼 수 있는 공고가 없으면 지원자를 읽지 않는다.
     */
    private buildBoards(postings: PostingResult[], viewer: FindBoardsQuery): BoardResult[] {
        const invitations = this.invitationService.findBoardInvitations(
            { ...viewer, posting_ids: postings.map((posting) => posting.posting_id) })
        const visible = postings.flatMap((posting, index) => {
            const invitation = invitations[index]
            return invitation.view_scope === 'NONE' ? [] : [{ posting, invitation }]
        })
        if (visible.length === 0) {
            return []
        }
        const applicantsByPosting = this.groupByPosting(this.applicantRepository.findAll())
        const today = this.now()
        return visible.map(({ posting, invitation }) => {
            const { view_scope: scope, interviewer_count, invitations: interviewers } = invitation
            const applicants = applicantsByPosting.get(posting.posting_id) ?? []
            const cards = this.toCards(applicants, scope, today)
            return {
                posting,
                interviewer_count,
                ...(interviewers !== undefined && { invitations: interviewers }),
                applicants: this.sortByWaiting(cards),
                ...(scope === 'FULL' && { excluded_count: applicants.length - cards.length }),
            }
        })
    }

    private groupByPosting(applicants: Applicant[]): Map<string, Applicant[]> {
        const groups = new Map<string, Applicant[]>()
        for (const applicant of applicants) {
            const group = groups.get(applicant.posting_id) ?? []
            group.push(applicant)
            groups.set(applicant.posting_id, group)
        }
        return groups
    }

    /** 보드와 같은 변환을 거친 값으로 세어, 기준이 같고 보내지 않는 값은 개수와 순서에도 쓰지 않는다. */
    private summarize({ view_scope, status_group, ...posting }: PostingViewResult, applicants: Applicant[], today: Date): SortablePosting {
        if (view_scope === 'NONE') {
            return { summary: { ...posting, can_view_applicants: false }, status_group, oldest_overdue_days: 0 }
        }
        const results = this.toCards(applicants, view_scope, today)
        const overdue = results.filter((result) => result.is_overdue)
        return {
            summary: {
                ...posting,
                can_view_applicants: true,
                stage_counts: this.countStages(results),
                overdue_count: overdue.length,
            },
            status_group,
            oldest_overdue_days: Math.max(0, ...overdue.map((result) => result.days_in_stage ?? 0)),
        }
    }

    /** 단계를 알 수 있는 지원자만 보는 범위에 맞는 값으로 바꾼다. 목록의 개수와 보드가 함께 쓴다. */
    private toCards(applicants: Applicant[], scope: Exclude<ViewScope, 'NONE'>, today: Date): ApplicantResult[] {
        return applicants
            .filter((applicant) => this.hasStage(applicant))
            .map((applicant) => toApplicantResult(applicant, scope, today))
    }

    private countStages(applicants: ApplicantResult[]): StageCountsResult {
        return Object.fromEntries(BOARD_STAGES.map((stage) =>
            [stage, applicants.filter((applicant) => applicant.stage === stage).length])) as StageCountsResult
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

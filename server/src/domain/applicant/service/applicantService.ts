import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import type { FindPostingQuery, PostingResult, PostingViewResult } from '../../posting/dto/postingDto.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import {
    toApplicantResult,
    type ApplicantResult,
    type BoardResult,
    type CreateApplicantCommand,
    type DeleteApplicantCommand,
    type FindBoardQuery,
    type FindBoardsQuery,
    type MoveApplicantCommand,
    type PostingSummaryResult,
    type StageCountsResult,
    type UpdateApplicantCommand,
    type UpdateApplicantMemoCommand,
} from '../dto/applicantDto.ts'
import { Applicant, BOARD_STAGES, type ApplicantProfile, type ApplicantStage } from '../entity/applicant.ts'
import { StageHistory } from '../entity/stageHistory.ts'
import type { ApplicantRepository, ApplicantRow } from '../repository/applicantRepository.ts'
import type { StageHistoryRepository } from '../repository/stageHistoryRepository.ts'

/** 목록에서 공고를 놓는 상태 순서. */
const STATUS_ORDER: Record<PostingViewResult['status_group'], number> = { OPEN: 0, OTHER: 1, CLOSED: 2 }

/** 로그에 적는 단계 이름. */
const STAGE_LABELS: Record<ApplicantStage, string> = {
    REJECTED: '불합격',
    DOCUMENT: '서류접수',
    INTERVIEW_REQUEST: '면접요청',
    INTERVIEW_DONE: '면접완료',
    ONBOARDING: '입사프로세스',
}

/** 로그에 적는 항목 이름. 값은 적지 않는다. */
const PROFILE_LABELS: Record<keyof ApplicantProfile, string> = {
    name: '이름',
    applied_on: '지원일',
    email: '이메일',
    career_summary: '경력_요약',
    resume_link: '이력서_링크',
    portfolio_link: '포트폴리오_링크',
    desired_salary: '희망_연봉',
    memo: '메모',
}

/** 공고 하나와, 순서를 정할 때만 쓰는 값. */
interface SortablePosting {
    summary: PostingSummaryResult
    status_group: PostingViewResult['status_group']
    /** 가장 오래 멈춘 주황 카드의 며칠째. 주황 카드가 없으면 0. */
    oldest_overdue_days: number
}

export interface ApplicantServiceDeps {
    applicantRepository: ApplicantRepository
    stageHistoryRepository: StageHistoryRepository
    postingService: PostingService
    invitationService: InvitationService
    accountService: AccountService
    lock: Lock
    logger: Logger
    now: () => Date
}

export class ApplicantService {
    private readonly applicantRepository: ApplicantRepository
    private readonly stageHistoryRepository: StageHistoryRepository
    private readonly postingService: PostingService
    private readonly invitationService: InvitationService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({
        applicantRepository,
        stageHistoryRepository,
        postingService,
        invitationService,
        accountService,
        lock,
        logger,
        now,
    }: ApplicantServiceDeps) {
        this.applicantRepository = applicantRepository
        this.stageHistoryRepository = stageHistoryRepository
        this.accountService = accountService
        this.lock = lock
        this.postingService = postingService
        this.invitationService = invitationService
        this.logger = logger
        this.now = now
    }

    /**
     * 공고에 지원자를 서류접수로 등록하고 단계 이력을 한 행 남긴다. 같은 이름은 화면에서 묻고 여기서는 막지 않는다.
     * 관리자가 보드에서 받는 모양으로 돌려준다.
     */
    create({ posting_id, requester_id, ...profile }: CreateApplicantCommand): ApplicantResult {
        const applicant = this.runAsAdmin(requester_id, () => {
            const posting = this.postingService.findById(posting_id)
            if (!posting) {
                throw new DomainError('공고가 없습니다')
            }
            if (posting.is_closed) {
                throw new DomainError('마감된 공고에는 등록할 수 없습니다')
            }
            const at = formatDateTime(this.now())
            const created = Applicant.create(posting_id, profile, at)
            // 한쪽 탭만 쓰이지 않게, 쓰기 전에 두 탭을 읽어 본다
            this.assertAllRowsReadable()
            const saved = this.applicantRepository.insert(created)
            try {
                this.stageHistoryRepository.insert(StageHistory.create(saved.applicant_id!, 'DOCUMENT', null, at))
            } catch (error) {
                this.cancelCreate(saved, at)
                throw error
            }
            return saved
        })
        this.logger.info(`지원자 등록: 지원자 ${applicant.applicant_id}번`)
        return this.toAdminResult(applicant)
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
     * 지원자를 다른 단계로 옮기고 단계 이력을 한 행 남긴다. 이미 그 단계면 아무것도 쓰지 않는다.
     * 마감 공고의 지원자도 옮길 수 있다. 관리자가 보드에서 받는 모양으로 돌려준다.
     */
    move({ applicant_id, updated_at, stage, requester_id }: MoveApplicantCommand): ApplicantResult {
        const { applicant, message } = this.runAsAdmin(requester_id, () => {
            this.assertAllRowsReadable()
            const row = this.getUnchangedRow(applicant_id, updated_at)
            const { applicant } = row
            const previous = applicant.stage
            const at = formatDateTime(this.now())
            if (!applicant.moveTo(stage, this.findLastRound(applicant_id), at)) {
                return { applicant, message: null }
            }
            // 지원자를 고치지 못하면 되돌릴 수 있게 이력을 먼저 쓴다
            const history = this.stageHistoryRepository.insert(
                StageHistory.create(applicant_id, stage, applicant.interview_round, at))
            try {
                this.applicantRepository.updateStage(row)
            } catch (error) {
                this.cancelHistory(history, at)
                throw error
            }
            const from = previous === null ? '알 수 없음' : STAGE_LABELS[previous]
            return { applicant, message: `단계 이동: 지원자 ${applicant_id}번, ${from} → ${STAGE_LABELS[stage]}` }
        })
        if (message) {
            this.logger.info(message)
        }
        return this.toAdminResult(applicant)
    }

    /** 지원자의 정보를 고친다. 바뀐 것이 없으면 아무것도 쓰지 않는다. 마감 공고의 지원자도 고칠 수 있다. */
    update({ applicant_id, updated_at, requester_id, ...changes }: UpdateApplicantCommand): ApplicantResult {
        return this.edit(applicant_id, updated_at, requester_id, changes)
    }

    /** 지원자의 메모를 고친다. 같은 메모면 아무것도 쓰지 않는다. */
    updateMemo({ applicant_id, updated_at, requester_id, memo }: UpdateApplicantMemoCommand): ApplicantResult {
        return this.edit(applicant_id, updated_at, requester_id, { memo })
    }

    /**
     * 지원자를 삭제 상태로 바꾼다. 수정시각과 단계 이력은 그대로 둔다.
     * 마감 공고의 지원자와 단계를 알 수 없는 지원자도 삭제할 수 있다.
     */
    delete({ applicant_id, updated_at, requester_id }: DeleteApplicantCommand): void {
        this.runAsAdmin(requester_id, () => {
            const row = this.getUnchangedRow(applicant_id, updated_at)
            row.applicant.softDelete(formatDateTime(this.now()))
            this.applicantRepository.softDeleteRow(row)
        })
        this.logger.info(`지원자 삭제: 지원자 ${applicant_id}번`)
    }

    /**
     * 바뀐 열만 쓰고, 관리자가 보드에서 받는 모양으로 돌려준다.
     * 새 번호를 매기지 않으므로 번호 칸이 잘못된 다른 행이 있어도 막지 않는다.
     */
    private edit(applicantId: number, updatedAt: string, requesterId: number, changes: Partial<ApplicantProfile>): ApplicantResult {
        const { applicant, changed } = this.runAsAdmin(requesterId, () => {
            const row = this.getUnchangedRow(applicantId, updatedAt)
            const changed = row.applicant.edit(changes, formatDateTime(this.now()))
            if (changed.length > 0) {
                this.applicantRepository.updateProfile(row, changed)
            }
            return { applicant: row.applicant, changed }
        })
        if (changed.length > 0) {
            this.logger.info(`지원자 수정: 지원자 ${applicantId}번, ${changed.map((field) => PROFILE_LABELS[field]).join(', ')}`)
        }
        return this.toAdminResult(applicant)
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
            const staged = applicants.filter((applicant) => this.hasStage(applicant))
            return {
                posting,
                interviewer_count,
                ...(interviewers !== undefined && { invitations: interviewers }),
                applicants: this.sortByWaiting(staged.map((applicant) => toApplicantResult(applicant, scope, today))),
                ...(scope === 'FULL' && { excluded_count: applicants.length - staged.length }),
            }
        })
    }

    /** 관리자가 보드에서 받는 모양으로 바꾼다. */
    private toAdminResult(applicant: Applicant): ApplicantResult {
        // 등록은 서류접수, 이동은 고른 단계이고 수정은 단계가 null이면 엔티티가 막으므로 여기서는 null이 아니다
        return toApplicantResult(applicant as Applicant & { stage: ApplicantStage }, 'FULL', this.now())
    }

    /** 잠금 안에서 요청한 사람이 아직 활성 관리자인지 다시 확인하고 실행한다. 잠금을 기다리는 동안 권한을 잃을 수 있다. */
    private runAsAdmin<T>(requesterId: number, task: () => T): T {
        return this.lock.run(() => {
            const requester = this.accountService.findById(requesterId)
            if (!requester || requester.status !== 'ACTIVE' || !requester.is_admin) {
                this.logger.warn('관리자 API 접근 거부')
                throw new ForbiddenError('관리자만 사용할 수 있습니다')
            }
            return task()
        })
    }

    /** 탭이나 헤더가 없으면 에러가 난다. 읽을 수 없는 행이 있으면 새 번호가 겹칠 수 있어 저장하지 않는다. */
    private assertAllRowsReadable(): void {
        for (const invalidRows of [this.applicantRepository.findInvalidRows(), this.stageHistoryRepository.findInvalidRows()]) {
            if (invalidRows.length > 0) {
                throw new DomainError(toInvalidRowsMessage(invalidRows))
            }
        }
    }

    /** 이력을 남기지 못한 지원자를 삭제 상태로 바꾼다. 그것도 실패하면 사람이 고칠 수 있게 번호를 남긴다. */
    private cancelCreate(applicant: Applicant, at: string): void {
        try {
            applicant.softDelete(at)
            this.applicantRepository.softDelete(applicant)
        } catch {
            this.logger.error(`지원자 ${applicant.applicant_id}번: 단계 이력 저장에 실패했고 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요`)
        }
    }

    /** 삭제되지 않은 지원자를 가져온다. 없거나 삭제됐거나, 공고가 삭제됐으면 에러를 낸다. */
    private getRow(applicantId: number): ApplicantRow {
        const row = this.applicantRepository.findRowById(applicantId)
        if (!row) {
            throw new DomainError('지원자가 없습니다')
        }
        if (!this.postingService.findById(row.applicant.posting_id)) {
            throw new DomainError('공고가 없습니다')
        }
        return row
    }

    /** 화면이 받은 뒤로 바뀌지 않은 지원자를 가져온다. 먼저 바뀌었으면 에러를 낸다. */
    private getUnchangedRow(applicantId: number, updatedAt: string): ApplicantRow {
        const row = this.getRow(applicantId)
        if (row.applicant.updated_at !== updatedAt) {
            throw new DomainError('다른 사람이 먼저 바꿨습니다. 새로고침해 주세요')
        }
        return row
    }

    /** 이력에 차수가 있는 가장 최근 기록의 차수. 없으면 null. */
    private findLastRound(applicantId: number): number | null {
        return this.stageHistoryRepository.findByApplicantId(applicantId)
            .find((history) => history.interview_round !== null)?.interview_round ?? null
    }

    /** 지원자를 옮기지 못한 이력을 삭제 상태로 바꾼다. 그것도 실패하면 사람이 고칠 수 있게 번호를 남긴다. */
    private cancelHistory(history: StageHistory, at: string): void {
        try {
            history.softDelete(at)
            this.stageHistoryRepository.softDelete(history)
        } catch {
            this.logger.error(`지원자 ${history.applicant_id}번: 단계 이동에 실패했고 이력을 되돌리지 못했습니다. 시트에서 삭제시각을 적어 주세요`)
        }
    }

    private groupByPosting(applicants: Applicant[]): Map<string, Applicant[]> {
        const groups = new Map<string, Applicant[]>()
        for (const applicant of applicants) {
            const group = groups.get(applicant.posting_id)
            if (group) {
                group.push(applicant)
            } else {
                groups.set(applicant.posting_id, [applicant])
            }
        }
        return groups
    }

    /** 보드와 같은 변환을 거친 값으로 세어, 기준이 같고 보내지 않는 값은 개수와 순서에도 쓰지 않는다. */
    private summarize({ view_scope, status_group, ...posting }: PostingViewResult, applicants: Applicant[], today: Date): SortablePosting {
        if (view_scope === 'NONE') {
            return { summary: { ...posting, can_view_applicants: false }, status_group, oldest_overdue_days: 0 }
        }
        const results = applicants
            .filter((applicant) => this.hasStage(applicant))
            .map((applicant) => toApplicantResult(applicant, view_scope, today))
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

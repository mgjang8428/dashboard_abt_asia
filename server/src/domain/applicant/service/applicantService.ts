import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import { toInvalidRowsMessage } from '../../../common/sheet/rowReader.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { PostingService } from '../../posting/service/postingService.ts'
import {
    toApplicantResult,
    type ApplicantResult,
    type CreateApplicantCommand,
    type DeleteApplicantCommand,
    type MoveApplicantCommand,
    type RecommendApplicantCommand,
    type UpdateApplicantCommand,
    type UpdateApplicantMemoCommand,
} from '../dto/applicantDto.ts'
import { Applicant, type ApplicantChanges, type ApplicantStage } from '../entity/applicant.ts'
import { StageHistory } from '../entity/stageHistory.ts'
import type { ApplicantRepository, ApplicantRow } from '../repository/applicantRepository.ts'
import type { StageHistoryRepository } from '../repository/stageHistoryRepository.ts'

/** 로그에 적는 단계 이름. */
const STAGE_LABELS: Record<ApplicantStage, string> = {
    REJECTED: '불합격',
    DOCUMENT: '서류접수',
    INTERVIEW_REQUEST: '면접요청',
    INTERVIEW_DONE: '면접완료',
    ONBOARDING: '입사프로세스',
}

/** 로그에 적는 항목 이름. 값은 적지 않는다. */
const PROFILE_LABELS: Record<keyof ApplicantChanges, string> = {
    name: '이름',
    applied_on: '지원일',
    email: '이메일',
    phone: '전화번호',
    career_summary: '경력_요약',
    resume_link: '이력서_링크',
    portfolio_link: '포트폴리오_링크',
    desired_salary: '희망_연봉',
    memo: '메모',
    skills: '스킬',
}

export interface ApplicantServiceDeps {
    applicantRepository: ApplicantRepository
    stageHistoryRepository: StageHistoryRepository
    postingService: PostingService
    accountService: AccountService
    lock: Lock
    logger: Logger
    now: () => Date
}

/** 지원자를 등록, 추가, 이동, 수정, 삭제한다. 관리자만 쓴다. */
export class ApplicantService {
    private readonly applicantRepository: ApplicantRepository
    private readonly stageHistoryRepository: StageHistoryRepository
    private readonly postingService: PostingService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({
        applicantRepository,
        stageHistoryRepository,
        postingService,
        accountService,
        lock,
        logger,
        now,
    }: ApplicantServiceDeps) {
        this.applicantRepository = applicantRepository
        this.stageHistoryRepository = stageHistoryRepository
        this.postingService = postingService
        this.accountService = accountService
        this.lock = lock
        this.logger = logger
        this.now = now
    }

    /**
     * 공고에 지원자를 서류접수로 등록하고 단계 이력을 한 행 남긴다. 같은 이름은 화면에서 묻고 여기서는 막지 않는다.
     * 관리자가 보드에서 받는 모양으로 돌려준다.
     */
    create({ posting_id, requester_id, skills, ...profile }: CreateApplicantCommand): ApplicantResult {
        const applicant = this.runAsAdmin(requester_id, () => {
            this.assertOpenPosting(posting_id)
            const at = formatDateTime(this.now())
            const created = Applicant.create(posting_id, profile, skills, at)
            // 한쪽 탭만 쓰이지 않게, 쓰기 전에 두 탭을 읽어 본다
            this.assertAllRowsReadable()
            return this.insertWithHistory(created, at)
        })
        this.logger.info(`지원자 등록: 지원자 ${applicant.applicant_id}번`)
        return this.toAdminResult(applicant)
    }

    /**
     * 지난 불합격자를 공고의 서류접수에 새 지원자로 추가하고 단계 이력을 한 행 남긴다. 고른 지원자는 고치지 않는다.
     * 같은 사람이 이미 그 공고에 있으면 추가하지 않는다. 관리자가 보드에서 받는 모양으로 돌려준다.
     */
    recommend({ applicant_id, posting_id, requester_id }: RecommendApplicantCommand): ApplicantResult {
        const applicant = this.runAsAdmin(requester_id, () => {
            this.assertOpenPosting(posting_id)
            this.assertAllRowsReadable()
            const applicants = this.applicantRepository.findAll()
            const source = applicants.find((candidate) => candidate.applicant_id === applicant_id)
            if (!source) {
                throw new DomainError('지원자가 없습니다')
            }
            const postingIds = new Set(this.postingService.findAllWithoutScope().map((posting) => posting.posting_id))
            if (!postingIds.has(source.posting_id)) {
                throw new DomainError('공고가 없습니다')
            }
            if (source.stage !== 'REJECTED') {
                throw new DomainError('불합격 지원자만 추가할 수 있습니다')
            }
            // 화면의 찾기처럼 삭제된 공고의 지원자는 없는 것으로 보고 따라간다
            const personOf = this.toPersonResolver(applicants.filter((candidate) => postingIds.has(candidate.posting_id)))
            const person = personOf(applicant_id)
            if (applicants.some((candidate) => candidate.posting_id === posting_id && personOf(candidate.applicant_id!) === person)) {
                throw new DomainError('이미 이 공고에 있는 지원자입니다')
            }
            const at = formatDateTime(this.now())
            return this.insertWithHistory(Applicant.recommend(source, posting_id, at), at)
        })
        this.logger.info(`재추천: 지원자 ${applicant_id}번 → 지원자 ${applicant.applicant_id}번`)
        return this.toAdminResult(applicant)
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
    private edit(applicantId: number, updatedAt: string, requesterId: number, changes: ApplicantChanges): ApplicantResult {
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

    /** 지원자를 추가할 수 있는, 있고 마감이 아닌 공고인지 확인한다. */
    private assertOpenPosting(postingId: string): void {
        const posting = this.postingService.findById(postingId)
        if (!posting) {
            throw new DomainError('공고가 없습니다')
        }
        if (posting.is_closed) {
            throw new DomainError('마감된 공고에는 등록할 수 없습니다')
        }
    }

    /** 지원자를 저장하고 서류접수 이력을 남긴다. 이력을 쓰지 못하면 지원자를 삭제 상태로 바꾼다. */
    private insertWithHistory(applicant: Applicant, at: string): Applicant {
        const saved = this.applicantRepository.insert(applicant)
        try {
            this.stageHistoryRepository.insert(StageHistory.create(saved.applicant_id!, 'DOCUMENT', null, at))
        } catch (error) {
            this.cancelCreate(saved, at)
            throw error
        }
        return saved
    }

    /**
     * 원래 지원자를 따라간 끝의 번호를 찾는 함수를 만든다. 이 번호가 같으면 같은 사람이다.
     * 목록에 없는(삭제된) 지원자에서는 그 번호에서 멈춘다.
     */
    private toPersonResolver(applicants: Applicant[]): (applicantId: number) => number {
        const sources = new Map(applicants.map((applicant) => [applicant.applicant_id!, applicant.source_applicant_id]))
        return (applicantId) => {
            const path: number[] = []
            let current = applicantId
            while (!path.includes(current)) {
                path.push(current)
                const source = sources.get(current)
                if (!source) {
                    return current
                }
                current = source
            }
            // 번호가 돌고 돌면 어디서 시작해도 같은 값이 되게 가장 작은 번호를 쓴다
            return Math.min(...path.slice(path.indexOf(current)))
        }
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

    /**
     * 화면이 받은 뒤로 바뀌지 않은, 삭제되지 않은 지원자를 가져온다.
     * 없거나 삭제됐거나, 공고가 삭제됐거나, 먼저 바뀌었으면 에러를 낸다.
     */
    private getUnchangedRow(applicantId: number, updatedAt: string): ApplicantRow {
        const row = this.applicantRepository.findRowById(applicantId)
        if (!row) {
            throw new DomainError('지원자가 없습니다')
        }
        if (!this.postingService.findById(row.applicant.posting_id)) {
            throw new DomainError('공고가 없습니다')
        }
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
}

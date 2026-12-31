import { formatDateTime } from '../../../common/dateTime.ts'
import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { Lock } from '../../../common/lock/scriptLock.ts'
import type { Logger } from '../../../common/logger/logger.ts'
import type { AccountService } from '../../account/service/accountService.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import {
    toPostingResult,
    type FindPostingQuery,
    type PostingResult,
    type PostingViewResult,
    type UpdatePostingBodyCommand,
} from '../dto/postingDto.ts'
import type { Posting } from '../entity/posting.ts'
import { PostingBody } from '../entity/postingBody.ts'
import type { PostingRepository } from '../repository/postingRepository.ts'

export interface PostingServiceDeps {
    postingRepository: PostingRepository
    invitationService: InvitationService
    accountService: AccountService
    lock: Lock
    logger: Logger
    now: () => Date
}

export class PostingService {
    private readonly postingRepository: PostingRepository
    private readonly invitationService: InvitationService
    private readonly accountService: AccountService
    private readonly lock: Lock
    private readonly logger: Logger
    private readonly now: () => Date

    constructor({ postingRepository, invitationService, accountService, lock, logger, now }: PostingServiceDeps) {
        this.postingRepository = postingRepository
        this.invitationService = invitationService
        this.accountService = accountService
        this.lock = lock
        this.logger = logger
        this.now = now
    }

    /** 삭제되지 않은 공고를 등록시각 최신순으로 찾는다. 보는 사람에 따라 볼 수 있는 범위가 다르다. */
    findAll(query: FindPostingQuery): PostingViewResult[] {
        return this.toViews(this.findSorted(), query)
    }

    /** 삭제되지 않은 공고를 등록시각 최신순으로 찾는다. 볼 수 있는 범위를 정하지 않아 초대를 읽지 않는다. */
    findAllWithoutScope(): PostingResult[] {
        return this.findSorted().map(toPostingResult)
    }

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): PostingResult | null {
        const posting = this.postingRepository.findById(postingId)
        return posting && toPostingResult(posting)
    }

    /** 삭제되지 않은 공고의 본문을 읽는다. 채용 공고 메뉴를 볼 수 있는 사람은 모두 볼 수 있다. 메뉴 확인은 필터가 한다. */
    findBody(postingId: string): string {
        const row = this.postingRepository.findRowById(postingId)
        if (!row) {
            throw new DomainError('공고가 없습니다')
        }
        const body = this.postingRepository.findBody(row)
        if (body === null) {
            throw new DomainError('공고가 없습니다')
        }
        return body
    }

    /**
     * 공고의 본문을 고치고 저장된 값을 돌려준다. 관리자만 쓴다.
     * 지금 본문과 같으면 쓰지 않고, 편집을 시작한 뒤 본문이 바뀌었으면 저장하지 않는다.
     */
    updateBody({ posting_id, body_html, original_body_html, requester_id }: UpdatePostingBodyCommand): string {
        return this.runAsAdmin(requester_id, () => {
            const body = PostingBody.create(body_html)
            const row = this.postingRepository.findRowById(posting_id)
            const current = row && this.postingRepository.findBody(row)
            if (!row || current === null) {
                throw new DomainError('공고가 없습니다')
            }
            if (body.isSameAs(current)) {
                return body.value
            }
            if (!new PostingBody(original_body_html).isSameAs(current)) {
                throw new DomainError('다른 사람이 먼저 고쳤습니다. 내용을 복사해 두고 다시 열어 주세요')
            }
            row.posting.markUpdated(formatDateTime(this.now()))
            this.postingRepository.updateBody(row, body.value)
            this.logger.info(`공고 본문 수정: 공고 ${posting_id}`)
            return body.value
        })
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

    /** 삭제되지 않은 공고를 등록시각 최신순으로 읽는다. */
    private findSorted(): Posting[] {
        return this.postingRepository.findAll().sort((a, b) => b.created_at.localeCompare(a.created_at))
    }

    /** 공고에 볼 수 있는 범위와 상태 구분을 붙인다. */
    private toViews(postings: Posting[], query: FindPostingQuery): PostingViewResult[] {
        const scopes = this.invitationService.findViewScopes({ ...query, posting_ids: postings.map((posting) => posting.posting_id) })
        return postings.map((posting, index) => ({
            ...toPostingResult(posting),
            view_scope: scopes[index],
            status_group: posting.statusGroup(),
        }))
    }
}

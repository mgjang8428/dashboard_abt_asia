import { DomainError, ForbiddenError } from '../../../common/errors.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import {
    toPostingResult,
    type FindPostingBodyQuery,
    type FindPostingQuery,
    type PostingResult,
    type PostingViewResult,
} from '../dto/postingDto.ts'
import type { Posting } from '../entity/posting.ts'
import type { PostingRepository } from '../repository/postingRepository.ts'

export interface PostingServiceDeps {
    postingRepository: PostingRepository
    invitationService: InvitationService
}

export class PostingService {
    private readonly postingRepository: PostingRepository
    private readonly invitationService: InvitationService

    constructor({ postingRepository, invitationService }: PostingServiceDeps) {
        this.postingRepository = postingRepository
        this.invitationService = invitationService
    }

    /** 보는 사람의 목록에 나오는 삭제되지 않은 공고를 등록시각 최신순으로 찾는다. */
    findAll(query: FindPostingQuery): PostingViewResult[] {
        const postings = this.postingRepository.findAll().sort((a, b) => b.created_at.localeCompare(a.created_at))
        return this.toViews(postings, query)
    }

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): PostingResult | null {
        const posting = this.postingRepository.findById(postingId)
        return posting && toPostingResult(posting)
    }

    /** 보는 사람의 목록에 나오는 공고의 본문을 읽는다. 지원자를 볼 수 있는지와는 상관없다. */
    findBody({ posting_id, ...viewer }: FindPostingBodyQuery): string {
        const row = this.postingRepository.findRowById(posting_id)
        if (!row) {
            throw new DomainError('공고가 없습니다')
        }
        // 목록과 같은 규칙으로 확인하고, 볼 수 없으면 본문을 읽지 않는다
        if (this.toViews([row.posting], viewer).length === 0) {
            throw new ForbiddenError('공고를 볼 권한이 없습니다')
        }
        const body = this.postingRepository.findBody(row)
        if (body === null) {
            throw new DomainError('공고가 없습니다')
        }
        return body
    }

    /** 공고에 볼 수 있는 범위와 상태 구분을 붙이고, 보는 사람의 목록에 나오지 않는 공고를 뺀다. */
    private toViews(postings: Posting[], query: FindPostingQuery): PostingViewResult[] {
        const scopes = this.invitationService.findViewScopes({ ...query, posting_ids: postings.map((posting) => posting.posting_id) })
        const views = postings.map((posting, index) => ({
            ...toPostingResult(posting),
            view_scope: scopes[index],
            status_group: posting.statusGroup(),
        }))
        return this.invitationService.listsOnlyInvited(query.is_admin, query.role_id)
            ? views.filter((view) => view.view_scope !== 'NONE')
            : views
    }
}

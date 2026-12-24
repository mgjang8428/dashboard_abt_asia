import type { InvitationService } from '../../invitation/service/invitationService.ts'
import { toPostingResult, type FindPostingQuery, type PostingListItemResult, type PostingResult } from '../dto/postingDto.ts'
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

    /** 삭제되지 않은 공고를 모두 찾는다. 지원자를 볼 수 있는 공고가 먼저이고, 그 안에서는 등록시각 최신순이다. */
    findAll(query: FindPostingQuery): PostingListItemResult[] {
        const postings = this.postingRepository.findAll()
        const scopes = this.invitationService.findViewScopes({ ...query, posting_ids: postings.map((posting) => posting.posting_id) })
        return postings
            .map((posting, index) => ({ posting, can_view_applicants: scopes[index] !== 'NONE' }))
            .sort((a, b) =>
                Number(b.can_view_applicants) - Number(a.can_view_applicants)
                || b.posting.created_at.localeCompare(a.posting.created_at))
            .map(({ posting, can_view_applicants }) => ({ ...toPostingResult(posting), can_view_applicants }))
    }

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): PostingResult | null {
        const posting = this.postingRepository.findById(postingId)
        return posting && toPostingResult(posting)
    }
}

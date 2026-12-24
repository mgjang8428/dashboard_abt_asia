import type { InvitationService } from '../../invitation/service/invitationService.ts'
import { toPostingResult, type FindPostingQuery, type PostingResult, type PostingViewResult } from '../dto/postingDto.ts'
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

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): PostingResult | null {
        const posting = this.postingRepository.findById(postingId)
        return posting && toPostingResult(posting)
    }
}

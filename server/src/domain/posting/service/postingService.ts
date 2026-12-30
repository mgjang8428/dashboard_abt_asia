import { DomainError } from '../../../common/errors.ts'
import type { InvitationService } from '../../invitation/service/invitationService.ts'
import {
    toPostingResult,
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

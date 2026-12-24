import type { ViewScope } from '../../invitation/dto/invitationDto.ts'
import type { Posting, PostingStatusGroup } from '../entity/posting.ts'

/** 공고 목록을 보는 사람. */
export interface FindPostingQuery {
    is_admin: boolean
    role_id: number
    employee_id: number
}

/** 본문을 보려는 사람과 공고. */
export interface FindPostingBodyQuery extends FindPostingQuery {
    posting_id: string
}

/** 저장된 공고. */
export interface PostingResult {
    posting_id: string
    title: string
    status: string
    /** 웹 주소가 아니면 null. */
    link: string | null
    /** 마감된 공고인지. */
    is_closed: boolean
}

/** 목록에 나오는 공고. 보는 사람에 따라 달라지는 값을 함께 담는다. */
export interface PostingViewResult extends PostingResult {
    /** 보는 사람이 이 공고의 지원자를 어디까지 볼 수 있는지. */
    view_scope: ViewScope
    status_group: PostingStatusGroup
}

export function toPostingResult(posting: Posting): PostingResult {
    return {
        posting_id: posting.posting_id,
        title: posting.title,
        status: posting.status,
        link: posting.webLink(),
        is_closed: posting.statusGroup() === 'CLOSED',
    }
}

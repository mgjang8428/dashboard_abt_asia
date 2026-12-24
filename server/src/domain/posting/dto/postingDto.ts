import type { Posting } from '../entity/posting.ts'

/** 공고 목록을 보는 사람. */
export interface FindPostingQuery {
    is_admin: boolean
    role_id: number
    employee_id: number
}

/** 저장된 공고. */
export interface PostingResult {
    posting_id: string
    title: string
    status: string
    /** 웹 주소가 아니면 null. */
    link: string | null
}

export interface PostingListItemResult extends PostingResult {
    /** 보는 사람이 이 공고의 지원자를 볼 수 있는지. */
    can_view_applicants: boolean
}

export function toPostingResult(posting: Posting): PostingResult {
    return {
        posting_id: posting.posting_id,
        title: posting.title,
        status: posting.status,
        link: posting.webLink(),
    }
}

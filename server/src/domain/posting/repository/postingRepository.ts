import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Posting } from '../entity/posting.ts'
import { POSTING_HEADERS, type PostingMapper } from './mapper/postingMapper.ts'

export interface PostingRepositoryDeps {
    postingSheet: SheetClient
    postingMapper: PostingMapper
}

export class PostingRepository {
    private readonly postingSheet: SheetClient
    private readonly postingMapper: PostingMapper

    constructor({ postingSheet, postingMapper }: PostingRepositoryDeps) {
        this.postingSheet = postingSheet
        this.postingMapper = postingMapper
    }

    /** 삭제되지 않은 공고를 시트 순서대로 읽는다. 공고_id가 빈 행은 빼고, 같은 공고_id가 여러 행이면 첫 행만 쓴다. */
    findAll(): Posting[] {
        const postings = new Map<string, Posting>()
        // 본문_html은 셀이 커서 필요한 열만 읽는다
        for (const { record } of this.postingSheet.readColumns(POSTING_HEADERS)) {
            const posting = this.postingMapper.toEntity(record)
            if (posting.isActive() && posting.posting_id !== '' && !postings.has(posting.posting_id)) {
                postings.set(posting.posting_id, posting)
            }
        }
        return [...postings.values()]
    }

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): Posting | null {
        return this.findAll().find((posting) => posting.posting_id === postingId) ?? null
    }
}

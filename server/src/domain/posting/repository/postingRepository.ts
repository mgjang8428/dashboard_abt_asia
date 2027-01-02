import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Posting } from '../entity/posting.ts'
import { POSTING_BODY_COLUMN, POSTING_COLUMNS, type PostingMapper } from './mapper/postingMapper.ts'

/** 공고와 그 공고가 적힌 시트의 행 번호. */
export interface PostingRow {
    rowNumber: number
    posting: Posting
}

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
        return this.findRows().map(({ posting }) => posting)
    }

    /** 공고_id로 찾는다. 없거나 삭제됐으면 null. */
    findById(postingId: string): Posting | null {
        return this.findRowById(postingId)?.posting ?? null
    }

    /** 공고_id로 행 번호까지 찾는다. 없거나 삭제됐으면 null. */
    findRowById(postingId: string): PostingRow | null {
        return this.findRows().find(({ posting }) => posting.posting_id === postingId) ?? null
    }

    /**
     * 그 행의 본문만 읽는다. 행을 찾은 뒤 시트가 바뀌어 그 행이 이 공고가 아니게 됐으면,
     * 다른 공고의 본문을 주지 않도록 null.
     */
    findBody({ rowNumber, posting }: PostingRow): string | null {
        const [row] = this.postingSheet.readRows([rowNumber])
        if (!row) {
            return null
        }
        const current = this.postingMapper.toEntity(row.record)
        return current.isActive() && current.posting_id === posting.posting_id ? row.record[POSTING_BODY_COLUMN] : null
    }

    /**
     * 그 행의 본문과 수정시각 두 칸만 쓴다. 같은 공고_id의 삭제된 행이 위에 있을 수 있어 행 번호로 쓴다.
     * 행 번호는 바뀔 수 있으므로 행 찾기부터 한 잠금 안에서 부른다.
     */
    updateBody({ rowNumber, posting }: PostingRow, body: string): void {
        this.postingSheet.updateRow(rowNumber, {
            [POSTING_BODY_COLUMN]: body,
            [POSTING_COLUMNS.updated_at]: posting.updated_at,
        })
    }

    /** findAll의 규칙으로 고른 공고와 행 번호. */
    private findRows(): PostingRow[] {
        const rows = new Map<string, PostingRow>()
        // 본문_html은 셀이 커서 필요한 열만 읽는다
        for (const { rowNumber, record } of this.postingSheet.readColumns(Object.values(POSTING_COLUMNS))) {
            const posting = this.postingMapper.toEntity(record)
            if (posting.isActive() && posting.posting_id !== '' && !rows.has(posting.posting_id)) {
                rows.set(posting.posting_id, { rowNumber, posting })
            }
        }
        return [...rows.values()]
    }
}

import type { Fields } from '../../../../common/fields.ts'
import type { SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Posting } from '../../entity/posting.ts'

/** 엔티티의 값 이름 → `공고` 탭의 열 이름. */
export const POSTING_COLUMNS = {
    posting_id: '공고_id',
    title: '공고명',
    status: '상태',
    link: '링크',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<Posting>, string>

/** 본문은 셀이 커서 엔티티에 담지 않고, 볼 때만 그 행에서 읽는다. */
export const POSTING_BODY_COLUMN = '본문_html'

/** `공고` 탭에 꼭 있어야 하는 헤더. */
export const POSTING_HEADERS = [...Object.values(POSTING_COLUMNS), POSTING_BODY_COLUMN]

export class PostingMapper {
    /** 시트 행을 공고로 바꾼다. */
    toEntity(record: SheetRecord): Posting {
        return new Posting({
            posting_id: record[POSTING_COLUMNS.posting_id],
            title: record[POSTING_COLUMNS.title],
            status: record[POSTING_COLUMNS.status],
            link: record[POSTING_COLUMNS.link],
            created_at: record[POSTING_COLUMNS.created_at],
            updated_at: record[POSTING_COLUMNS.updated_at],
            deleted_at: record[POSTING_COLUMNS.deleted_at],
        })
    }

    /** 공고를 시트 행으로 바꾼다. */
    toRecord(posting: Posting): SheetRecord {
        return {
            [POSTING_COLUMNS.posting_id]: posting.posting_id,
            [POSTING_COLUMNS.title]: posting.title,
            [POSTING_COLUMNS.status]: posting.status,
            [POSTING_COLUMNS.link]: posting.link,
            [POSTING_COLUMNS.created_at]: posting.created_at,
            [POSTING_COLUMNS.updated_at]: posting.updated_at,
            [POSTING_COLUMNS.deleted_at]: posting.deleted_at,
        }
    }
}

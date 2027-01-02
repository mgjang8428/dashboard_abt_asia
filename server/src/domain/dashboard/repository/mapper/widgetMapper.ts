import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Widget } from '../../entity/widget.ts'

/** 엔티티의 값 이름 → `대시보드_칸` 탭의 열 이름. */
export const WIDGET_COLUMNS = {
    widget_id: '칸_id',
    title: '제목',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
    metric_id: '지표',
} as const satisfies Record<keyof Fields<Widget>, string>

export const WIDGET_HEADERS = Object.values(WIDGET_COLUMNS)

export class WidgetMapper {
    /** 시트 행을 칸으로 바꾼다. */
    toEntity(record: SheetRecord): Widget {
        return new Widget({
            widget_id: toNum(record[WIDGET_COLUMNS.widget_id], WIDGET_COLUMNS.widget_id),
            title: record[WIDGET_COLUMNS.title],
            created_at: record[WIDGET_COLUMNS.created_at],
            updated_at: record[WIDGET_COLUMNS.updated_at],
            deleted_at: record[WIDGET_COLUMNS.deleted_at],
            metric_id: record[WIDGET_COLUMNS.metric_id],
        })
    }

    /** 칸을 시트 행으로 바꾼다. */
    toRecord(widget: Widget): SheetRecord {
        return {
            [WIDGET_COLUMNS.widget_id]: widget.widget_id === null ? '' : String(widget.widget_id),
            [WIDGET_COLUMNS.title]: widget.title,
            [WIDGET_COLUMNS.created_at]: widget.created_at,
            [WIDGET_COLUMNS.updated_at]: widget.updated_at,
            [WIDGET_COLUMNS.deleted_at]: widget.deleted_at,
            [WIDGET_COLUMNS.metric_id]: widget.metric_id,
        }
    }
}

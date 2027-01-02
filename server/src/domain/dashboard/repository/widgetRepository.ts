import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Widget } from '../entity/widget.ts'
import { WIDGET_COLUMNS, type WidgetMapper } from './mapper/widgetMapper.ts'

/** 칸과 그 칸이 적힌 시트의 행 번호. */
export interface WidgetRow {
    rowNumber: number
    widget: Widget
}

export interface WidgetRepositoryDeps {
    widgetSheet: SheetClient
    widgetMapper: WidgetMapper
    rowReader: RowReader
}

export class WidgetRepository {
    private readonly widgetSheet: SheetClient
    private readonly widgetMapper: WidgetMapper
    private readonly rowReader: RowReader

    constructor({ widgetSheet, widgetMapper, rowReader }: WidgetRepositoryDeps) {
        this.widgetSheet = widgetSheet
        this.widgetMapper = widgetMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(widget: Widget): Widget {
        const record = this.widgetSheet.insert(WIDGET_COLUMNS.widget_id, this.widgetMapper.toRecord(widget))
        return this.widgetMapper.toEntity(record)
    }

    /** 삭제되지 않은 칸을 시트 순서대로 모두 읽는다. */
    findAll(): Widget[] {
        return this.readRows().entities.filter((widget) => widget.isActive())
    }

    /**
     * 번호로 삭제되지 않은 칸과 행 번호를 찾는다. 없으면 null.
     * 같은 번호의 삭제된 행이 위에 있어도 유효한 행을 찾는다.
     */
    findRowById(widgetId: number): WidgetRow | null {
        const row = this.widgetSheet.read().rows.find(({ record }) =>
            Number(record[WIDGET_COLUMNS.widget_id]) === widgetId && record[WIDGET_COLUMNS.deleted_at] === '')
        return row ? { rowNumber: row.rowNumber, widget: this.widgetMapper.toEntity(row.record) } : null
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 탭이나 헤더가 없으면 에러를 낸다. */
    findInvalidRows(): InvalidRow[] {
        return this.readRows().invalidRows
    }

    /**
     * 제목, 지표, 수정시각 칸만 적는다. 번호로 찾으면 같은 번호의 삭제된 행에 쓸 수 있어 행 번호로 쓴다.
     * 행 번호는 바뀔 수 있으므로 찾기부터 한 잠금 안에서 부른다.
     */
    updateContent(row: WidgetRow): void {
        this.updateColumns(row, ['title', 'metric_id', 'updated_at'])
    }

    /** `삭제시각` 칸만 읽은 행 번호에 적는다. updateContent처럼 찾기부터 한 잠금 안에서 부른다. */
    softDeleteRow(row: WidgetRow): void {
        this.updateColumns(row, ['deleted_at'])
    }

    private updateColumns({ rowNumber, widget }: WidgetRow, fields: readonly (keyof typeof WIDGET_COLUMNS)[]): void {
        const record = this.widgetMapper.toRecord(widget)
        const columns = fields.map((field) => WIDGET_COLUMNS[field])
        this.widgetSheet.updateRow(rowNumber, Object.fromEntries(columns.map((column) => [column, record[column]])))
    }

    /** 탭을 읽어 엔티티와 읽을 수 없는 행으로 나눈다. */
    private readRows() {
        return this.rowReader.read(this.widgetSheet.read(), (record) => this.widgetMapper.toEntity(record))
    }
}

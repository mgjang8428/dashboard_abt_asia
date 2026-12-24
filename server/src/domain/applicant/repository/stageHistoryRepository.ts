import type { InvalidRow, RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { StageHistory } from '../entity/stageHistory.ts'
import { STAGE_HISTORY_COLUMNS, type StageHistoryMapper } from './mapper/stageHistoryMapper.ts'

export interface StageHistoryRepositoryDeps {
    stageHistorySheet: SheetClient
    stageHistoryMapper: StageHistoryMapper
    rowReader: RowReader
}

export class StageHistoryRepository {
    private readonly stageHistorySheet: SheetClient
    private readonly stageHistoryMapper: StageHistoryMapper
    private readonly rowReader: RowReader

    constructor({ stageHistorySheet, stageHistoryMapper, rowReader }: StageHistoryRepositoryDeps) {
        this.stageHistorySheet = stageHistorySheet
        this.stageHistoryMapper = stageHistoryMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장하고, 번호가 붙은 결과를 반환한다. */
    insert(history: StageHistory): StageHistory {
        const record = this.stageHistorySheet.insert(STAGE_HISTORY_COLUMNS.history_id, this.stageHistoryMapper.toRecord(history))
        return this.stageHistoryMapper.toEntity(record)
    }

    /** 번호 칸이 잘못돼 읽을 수 없는 행을 찾는다. 탭이나 헤더가 없으면 에러를 낸다. */
    findInvalidRows(): InvalidRow[] {
        return this.rowReader.read(this.stageHistorySheet.read(), (record) => this.stageHistoryMapper.toEntity(record)).invalidRows
    }
}

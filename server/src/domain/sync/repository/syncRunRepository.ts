import type { RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { SyncRun } from '../entity/syncRun.ts'
import { SYNC_RUN_COLUMNS, type SyncRunMapper } from './mapper/syncRunMapper.ts'

export interface SyncRunRepositoryDeps {
    syncRunSheet: SheetClient
    syncRunMapper: SyncRunMapper
    rowReader: RowReader
}

export class SyncRunRepository {
    private readonly syncRunSheet: SheetClient
    private readonly syncRunMapper: SyncRunMapper
    private readonly rowReader: RowReader

    constructor({ syncRunSheet, syncRunMapper, rowReader }: SyncRunRepositoryDeps) {
        this.syncRunSheet = syncRunSheet
        this.syncRunMapper = syncRunMapper
        this.rowReader = rowReader
    }

    /** 다음 번호를 매겨 저장한다. 번호가 잘못된 행이 있어도 저장한다. */
    insert(run: SyncRun): SyncRun {
        const [record] = this.syncRunSheet.insertAll(SYNC_RUN_COLUMNS.run_id, [this.syncRunMapper.toRecord(run)])
        return this.syncRunMapper.toEntity(record)
    }

    /** 모든 실행을 번호가 큰(최신) 것부터 찾는다. */
    findAll(): SyncRun[] {
        return this.rowReader.read(this.syncRunSheet.read(), (record) => this.syncRunMapper.toEntity(record)).entities
            .sort((a, b) => b.run_id! - a.run_id!)
    }

    /** 번호로 찾는다. 없으면 null. */
    findById(runId: number): SyncRun | null {
        return this.findAll().find((run) => run.run_id === runId) ?? null
    }

    /** 번호가 같은 행을 덮어쓴다. */
    update(run: SyncRun): void {
        this.syncRunSheet.update(SYNC_RUN_COLUMNS.run_id, this.syncRunMapper.toRecord(run))
    }
}

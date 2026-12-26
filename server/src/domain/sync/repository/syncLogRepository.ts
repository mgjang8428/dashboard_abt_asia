import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { SyncLog } from '../entity/syncLog.ts'
import type { SyncLogMapper } from './mapper/syncLogMapper.ts'

export interface SyncLogRepositoryDeps {
    syncLogSheet: SheetClient
    syncLogMapper: SyncLogMapper
}

export class SyncLogRepository {
    private readonly syncLogSheet: SheetClient
    private readonly syncLogMapper: SyncLogMapper

    constructor({ syncLogSheet, syncLogMapper }: SyncLogRepositoryDeps) {
        this.syncLogSheet = syncLogSheet
        this.syncLogMapper = syncLogMapper
    }

    /** 여러 줄을 맨 아래에 한 번에 저장한다. 행 번호가 겹치지 않게 잠금 안에서 부른다. */
    insertAll(logs: readonly SyncLog[]): void {
        this.syncLogSheet.appendAll(logs.map((log) => this.syncLogMapper.toRecord(log)))
    }

    /** 탭이나 필요한 헤더가 없으면 에러를 낸다. 쌓인 로그는 읽지 않고 헤더만 읽는다. */
    assertWritable(): void {
        this.syncLogSheet.readRows([])
    }

    /** 실행의 로그를 저장한 순서대로 찾는다. 행을 하나씩 읽지 않도록 탭 전체를 한 번에 읽는다. */
    findByRunId(runId: number): SyncLog[] {
        return this.syncLogSheet.read().rows.map(({ record }) => this.syncLogMapper.toEntity(record)).filter((log) => log.run_id === runId)
    }
}

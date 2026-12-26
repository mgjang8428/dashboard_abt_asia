import type { SyncName } from '../../../../common/errors.ts'
import type { Fields } from '../../../../common/fields.ts'
import { toNum, toReadableNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { SyncRun } from '../../entity/syncRun.ts'

/** 엔티티의 값 이름 → `동기화_실행` 탭의 열 이름. 기록이라 수정·삭제 시각이 없다. */
export const SYNC_RUN_COLUMNS = {
    run_id: '실행_id',
    sync: '종류',
    result: '결과',
    inserted: '추가',
    updated: '수정',
    deleted: '삭제',
    restored: '복구',
    skipped: '건너뜀',
    duplicated: '중복',
    message: '메시지',
    started_at: '시작시각',
    finished_at: '종료시각',
} as const satisfies Record<keyof Fields<SyncRun>, string>

export const SYNC_RUN_HEADERS = Object.values(SYNC_RUN_COLUMNS)

export class SyncRunMapper {
    /** 시트 행을 실행 기록으로 바꾼다. */
    toEntity(record: SheetRecord): SyncRun {
        const result = record[SYNC_RUN_COLUMNS.result]
        const count = (column: string) => toReadableNum(record[column]) ?? 0
        return new SyncRun({
            run_id: toNum(record[SYNC_RUN_COLUMNS.run_id], SYNC_RUN_COLUMNS.run_id),
            sync: record[SYNC_RUN_COLUMNS.sync] as SyncName,
            // 알 수 없는 값을 성공으로 보지 않는다
            result: result === 'SUCCESS' || result === 'RUNNING' ? result : 'FAILED',
            inserted: count(SYNC_RUN_COLUMNS.inserted),
            updated: count(SYNC_RUN_COLUMNS.updated),
            deleted: count(SYNC_RUN_COLUMNS.deleted),
            restored: count(SYNC_RUN_COLUMNS.restored),
            skipped: count(SYNC_RUN_COLUMNS.skipped),
            duplicated: count(SYNC_RUN_COLUMNS.duplicated),
            message: record[SYNC_RUN_COLUMNS.message],
            started_at: record[SYNC_RUN_COLUMNS.started_at],
            finished_at: record[SYNC_RUN_COLUMNS.finished_at],
        })
    }

    /** 실행 기록을 시트 행으로 바꾼다. 새 실행은 번호를 비워 둔다. */
    toRecord(run: SyncRun): SheetRecord {
        return {
            [SYNC_RUN_COLUMNS.run_id]: run.run_id === null ? '' : String(run.run_id),
            [SYNC_RUN_COLUMNS.sync]: run.sync,
            [SYNC_RUN_COLUMNS.result]: run.result,
            [SYNC_RUN_COLUMNS.inserted]: String(run.inserted),
            [SYNC_RUN_COLUMNS.updated]: String(run.updated),
            [SYNC_RUN_COLUMNS.deleted]: String(run.deleted),
            [SYNC_RUN_COLUMNS.restored]: String(run.restored),
            [SYNC_RUN_COLUMNS.skipped]: String(run.skipped),
            [SYNC_RUN_COLUMNS.duplicated]: String(run.duplicated),
            [SYNC_RUN_COLUMNS.message]: run.message,
            [SYNC_RUN_COLUMNS.started_at]: run.started_at,
            [SYNC_RUN_COLUMNS.finished_at]: run.finished_at,
        }
    }
}

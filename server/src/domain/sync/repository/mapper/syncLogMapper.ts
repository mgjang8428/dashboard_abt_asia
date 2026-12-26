import type { Fields } from '../../../../common/fields.ts'
import { toReadableNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { SyncLog } from '../../entity/syncLog.ts'

/** 엔티티의 값 이름 → `동기화_로그` 탭의 열 이름. */
export const SYNC_LOG_COLUMNS = {
    run_id: '실행_id',
    level: '레벨',
    key: '사번',
    message: '내용',
    created_at: '등록시각',
} as const satisfies Record<keyof Fields<SyncLog>, string>

export const SYNC_LOG_HEADERS = Object.values(SYNC_LOG_COLUMNS)

export class SyncLogMapper {
    /** 시트 행을 로그로 바꾼다. 실행 번호를 읽을 수 없는 행은 어느 실행에도 속하지 않는 0번으로 본다. */
    toEntity(record: SheetRecord): SyncLog {
        return new SyncLog({
            run_id: toReadableNum(record[SYNC_LOG_COLUMNS.run_id]) ?? 0,
            level: record[SYNC_LOG_COLUMNS.level] as SyncLog['level'],
            key: record[SYNC_LOG_COLUMNS.key],
            message: record[SYNC_LOG_COLUMNS.message],
            created_at: record[SYNC_LOG_COLUMNS.created_at],
        })
    }

    toRecord(log: SyncLog): SheetRecord {
        return {
            [SYNC_LOG_COLUMNS.run_id]: String(log.run_id),
            [SYNC_LOG_COLUMNS.level]: log.level,
            [SYNC_LOG_COLUMNS.key]: log.key,
            [SYNC_LOG_COLUMNS.message]: log.message,
            [SYNC_LOG_COLUMNS.created_at]: log.created_at,
        }
    }
}

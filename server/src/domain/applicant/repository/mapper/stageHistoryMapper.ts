import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { StageHistory } from '../../entity/stageHistory.ts'
import { STAGE_TEXTS, toRound, toStage } from './applicantMapper.ts'

/** 엔티티의 값 이름 → `단계_이력` 탭의 열 이름. */
export const STAGE_HISTORY_COLUMNS = {
    history_id: '이력_id',
    applicant_id: '지원자_id',
    stage: '단계',
    interview_round: '면접_차수',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<StageHistory>, string>

export const STAGE_HISTORY_HEADERS = Object.values(STAGE_HISTORY_COLUMNS)

export class StageHistoryMapper {
    /** 시트 행을 단계 이력으로 바꾼다. */
    toEntity(record: SheetRecord): StageHistory {
        return new StageHistory({
            history_id: toNum(record[STAGE_HISTORY_COLUMNS.history_id], STAGE_HISTORY_COLUMNS.history_id),
            applicant_id: toNum(record[STAGE_HISTORY_COLUMNS.applicant_id], STAGE_HISTORY_COLUMNS.applicant_id),
            stage: toStage(record[STAGE_HISTORY_COLUMNS.stage]),
            interview_round: toRound(record[STAGE_HISTORY_COLUMNS.interview_round]),
            created_at: record[STAGE_HISTORY_COLUMNS.created_at],
            updated_at: record[STAGE_HISTORY_COLUMNS.updated_at],
            deleted_at: record[STAGE_HISTORY_COLUMNS.deleted_at],
        })
    }

    /** 단계 이력을 시트 행으로 바꾼다. 새 기록은 번호를 비워 둔다. */
    toRecord(history: StageHistory): SheetRecord {
        return {
            [STAGE_HISTORY_COLUMNS.history_id]: history.history_id === null ? '' : String(history.history_id),
            [STAGE_HISTORY_COLUMNS.applicant_id]: String(history.applicant_id),
            [STAGE_HISTORY_COLUMNS.stage]: history.stage === null ? '' : STAGE_TEXTS[history.stage],
            [STAGE_HISTORY_COLUMNS.interview_round]: history.interview_round === null ? '' : String(history.interview_round),
            [STAGE_HISTORY_COLUMNS.created_at]: history.created_at,
            [STAGE_HISTORY_COLUMNS.updated_at]: history.updated_at,
            [STAGE_HISTORY_COLUMNS.deleted_at]: history.deleted_at,
        }
    }
}

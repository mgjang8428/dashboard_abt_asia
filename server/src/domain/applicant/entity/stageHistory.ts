import type { Fields } from '../../../common/fields.ts'
import type { ApplicantStage } from './applicant.ts'

/** 지원자를 어느 단계로 옮겼다는 기록. `created_at`이 옮긴 시각이다. */
export class StageHistory {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly history_id: number | null
    readonly applicant_id: number
    /** 알 수 없는 값이면 null. */
    stage: ApplicantStage | null
    /** 면접 단계가 아니면 null. */
    interview_round: number | null
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<StageHistory>) {
        this.history_id = fields.history_id
        this.applicant_id = fields.applicant_id
        this.stage = fields.stage
        this.interview_round = fields.interview_round
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 저장할 새 기록을 만든다. */
    static create(applicant_id: number, stage: ApplicantStage, interview_round: number | null, at: string): StageHistory {
        return new StageHistory({
            history_id: null,
            applicant_id,
            stage,
            interview_round,
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /** 삭제되지 않은 기록인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }
}

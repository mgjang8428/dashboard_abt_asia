import type { Fields } from '../../../common/fields.ts'

/** 실행 중에 남긴 기록 한 줄. */
export class SyncLog {
    readonly run_id: number
    readonly level: 'INFO' | 'WARN' | 'ERROR'
    /** 사번. 행과 상관없으면 빈 문자열. */
    readonly key: string
    readonly message: string
    readonly created_at: string

    constructor(fields: Fields<SyncLog>) {
        this.run_id = fields.run_id
        this.level = fields.level
        this.key = fields.key
        this.message = fields.message
        this.created_at = fields.created_at
    }
}

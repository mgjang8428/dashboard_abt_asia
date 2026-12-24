import type { Fields } from '../../../common/fields.ts'

/** 공고 단위의 면접관 초대. 1단계에서는 읽기만 한다. */
export class Invitation {
    readonly invitation_id: number
    readonly posting_id: string
    /** 초대받은 사람의 직원 번호. */
    readonly participant_id: number
    /** 초대한 사람의 직원 번호. */
    readonly inviter_id: number
    readonly created_at: string
    updated_at: string
    deleted_at: string

    constructor(fields: Fields<Invitation>) {
        this.invitation_id = fields.invitation_id
        this.posting_id = fields.posting_id
        this.participant_id = fields.participant_id
        this.inviter_id = fields.inviter_id
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 삭제되지 않은 초대인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }
}

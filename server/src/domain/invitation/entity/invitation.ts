import type { Fields } from '../../../common/fields.ts'

/** 새 초대를 만들 때 정하는 값. */
type NewInvitation = Pick<Invitation, 'posting_id' | 'participant_id' | 'inviter_id'>

/** 공고 단위의 면접관 초대. */
export class Invitation {
    /** 저장하기 전에는 null. 번호는 저장할 때 repository가 매긴다. */
    readonly invitation_id: number | null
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

    /** 저장할 새 초대를 만든다. */
    static create({ posting_id, participant_id, inviter_id }: NewInvitation, at: string): Invitation {
        return new Invitation({
            invitation_id: null,
            posting_id,
            participant_id,
            inviter_id,
            created_at: at,
            updated_at: at,
            deleted_at: '',
        })
    }

    /** 삭제되지 않은 초대인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }

    /** 삭제 시각을 기록한다. */
    softDelete(at: string): void {
        this.deleted_at = at
    }
}

import type { Fields } from '../../../common/fields.ts'

/** 계정의 권한. 시트에서 읽기만 한다. */
export class Role {
    readonly role_id: number
    readonly name: string
    readonly created_at: string
    readonly updated_at: string
    /** 비어 있으면 유효한 행, 값이 있으면 소프트 삭제된 행. */
    readonly deleted_at: string

    constructor(fields: Fields<Role>) {
        this.role_id = fields.role_id
        this.name = fields.name
        this.created_at = fields.created_at
        this.updated_at = fields.updated_at
        this.deleted_at = fields.deleted_at
    }

    /** 삭제되지 않은 권한인지 확인한다. */
    isActive(): boolean {
        return this.deleted_at === ''
    }
}

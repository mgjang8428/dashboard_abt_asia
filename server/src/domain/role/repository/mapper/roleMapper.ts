import type { Fields } from '../../../../common/fields.ts'
import { toNum, type SheetRecord } from '../../../../common/sheet/sheetFormat.ts'
import { Role } from '../../entity/role.ts'

/** 엔티티의 값 이름 → `권한` 탭의 열 이름. */
export const ROLE_COLUMNS = {
    role_id: '권한_id',
    name: '권한명',
    created_at: '등록시각',
    updated_at: '수정시각',
    deleted_at: '삭제시각',
} as const satisfies Record<keyof Fields<Role>, string>

export const ROLE_HEADERS = Object.values(ROLE_COLUMNS)

export class RoleMapper {
    /** 시트 행을 권한으로 바꾼다. */
    toEntity(record: SheetRecord): Role {
        return new Role({
            role_id: toNum(record[ROLE_COLUMNS.role_id], ROLE_COLUMNS.role_id),
            name: record[ROLE_COLUMNS.name],
            created_at: record[ROLE_COLUMNS.created_at],
            updated_at: record[ROLE_COLUMNS.updated_at],
            deleted_at: record[ROLE_COLUMNS.deleted_at],
        })
    }
}

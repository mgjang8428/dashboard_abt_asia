import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Role } from '../entity/role.ts'
import type { RoleMapper } from './mapper/roleMapper.ts'

export interface RoleRepositoryDeps {
    roleSheet: SheetClient
    roleMapper: RoleMapper
}

export class RoleRepository {
    private readonly roleSheet: SheetClient
    private readonly roleMapper: RoleMapper

    constructor({ roleSheet, roleMapper }: RoleRepositoryDeps) {
        this.roleSheet = roleSheet
        this.roleMapper = roleMapper
    }

    /** 삭제되지 않은 권한을 시트에 적힌 순서대로 모두 읽는다. */
    findAll(): Role[] {
        return this.roleSheet.read().rows
            .map((row) => this.roleMapper.toEntity(row.record))
            .filter((role) => role.isActive())
    }
}

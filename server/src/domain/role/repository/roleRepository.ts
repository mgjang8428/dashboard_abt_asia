import type { RowReader } from '../../../common/sheet/rowReader.ts'
import type { SheetClient } from '../../../common/sheet/sheetClient.ts'
import type { Role } from '../entity/role.ts'
import type { RoleMapper } from './mapper/roleMapper.ts'

export interface RoleRepositoryDeps {
    roleSheet: SheetClient
    roleMapper: RoleMapper
    rowReader: RowReader
}

export class RoleRepository {
    private readonly roleSheet: SheetClient
    private readonly roleMapper: RoleMapper
    private readonly rowReader: RowReader

    constructor({ roleSheet, roleMapper, rowReader }: RoleRepositoryDeps) {
        this.roleSheet = roleSheet
        this.roleMapper = roleMapper
        this.rowReader = rowReader
    }

    /** 삭제되지 않은 권한을 시트에 적힌 순서대로 모두 읽는다. */
    findAll(): Role[] {
        return this.rowReader.read(this.roleSheet.read(), (record) => this.roleMapper.toEntity(record)).entities
            .filter((role) => role.isActive())
    }
}

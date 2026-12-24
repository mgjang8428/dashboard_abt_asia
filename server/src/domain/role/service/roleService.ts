import { toRoleResult, type RoleResult } from '../dto/roleDto.ts'
import type { RoleRepository } from '../repository/roleRepository.ts'

export interface RoleServiceDeps {
    roleRepository: RoleRepository
}

export class RoleService {
    private readonly roleRepository: RoleRepository

    constructor({ roleRepository }: RoleServiceDeps) {
        this.roleRepository = roleRepository
    }

    /** 삭제되지 않은 권한을 모두 찾는다. */
    findAll(): RoleResult[] {
        return this.roleRepository.findAll().map(toRoleResult)
    }

    /** 번호로 찾는다. 없거나 삭제됐으면 null. */
    findById(roleId: number): RoleResult | null {
        return this.findAll().find((role) => role.role_id === roleId) ?? null
    }
}

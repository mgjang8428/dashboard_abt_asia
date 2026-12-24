import type { Role } from '../entity/role.ts'

export interface RoleResult {
    role_id: number
    name: string
}

export function toRoleResult(role: Role): RoleResult {
    return { role_id: role.role_id, name: role.name }
}

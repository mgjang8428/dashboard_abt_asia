import type { Menu, MenuAccess, MenuRoleId } from '../entity/menuAccess.ts'
import type { SystemSetting } from '../entity/systemSetting.ts'

export interface UpdateSettingCommand {
    log_debug: boolean
    log_info: boolean
}

export interface SettingResult {
    log_debug: boolean
    log_info: boolean
}

export function toSettingResult({ log_debug, log_info }: SystemSetting): SettingResult {
    return { log_debug, log_info }
}

export interface UpdateMenuAccessCommand {
    role_id: number
    menu: string
    enabled: boolean
}

/** 메뉴를 볼 수 있는지 판단할 사람. */
export interface MenuViewerQuery {
    is_admin: boolean
    role_id: number
}

export interface MenuAccessResult {
    role_id: MenuRoleId
    /** 권한 탭에 없으면 null. */
    name: string | null
    menus: Record<Menu, boolean>
}

export function toMenuAccessResult(roleId: MenuRoleId, name: string | null, accesses: MenuAccess[]): MenuAccessResult {
    const menus = Object.fromEntries(accesses.map(({ menu, enabled }) => [menu, enabled])) as Record<Menu, boolean>
    return { role_id: roleId, name, menus }
}

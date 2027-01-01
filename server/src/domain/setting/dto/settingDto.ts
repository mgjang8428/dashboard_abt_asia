import type { AiProvider, AiSetting } from '../entity/aiProvider.ts'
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

/** 바꾸는 값 하나만 담는다. */
export interface UpdateAiProviderCommand {
    enabled?: boolean
    provider?: AiProvider
}

export interface AiProviderResult {
    /** AI 기능 스위치. */
    enabled: boolean
    /** 고른 AI. 고르지 않았으면 null. */
    provider: AiProvider | null
    /** 키가 있는 AI. */
    available: AiProvider[]
}

export function toAiProviderResult({ enabled, provider }: AiSetting, available: AiProvider[]): AiProviderResult {
    return { enabled, provider, available }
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

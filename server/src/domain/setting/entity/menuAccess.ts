import type { Fields } from '../../../common/fields.ts'

/** 켜고 끄는 메뉴. 화면의 탭 이름과 같은 값이고, 화면에 보이는 순서다. */
export const MENUS = ['recruit', 'dashboard'] as const
export type Menu = (typeof MENUS)[number]

export const MENU_LABELS: Record<Menu, string> = { recruit: '채용 공고', dashboard: '대시보드' }

/** 메뉴를 정하는 권한(2 C레벨, 3 일반). 관리자는 항상 모든 메뉴를 보므로 없다. */
export const MENU_ROLE_IDS = [2, 3] as const
export type MenuRoleId = (typeof MENU_ROLE_IDS)[number]

/** 저장한 적이 없을 때의 값. 민감한 메뉴는 꺼짐으로 시작한다. */
const DEFAULTS: Record<Menu, Record<MenuRoleId, boolean>> = {
    recruit: { 2: true, 3: true },
    dashboard: { 2: false, 3: false },
}

export function isMenu(value: string): value is Menu {
    return (MENUS as readonly string[]).includes(value)
}

export function isMenuRole(roleId: number): roleId is MenuRoleId {
    return (MENU_ROLE_IDS as readonly number[]).includes(roleId)
}

/**
 * 관리자는 모든 메뉴를 보고 저장된 값을 읽지 않는다. 메뉴를 정하는 권한은 저장된 값대로, 그 외 번호는 모두 거부한다.
 */
export function canViewMenu(
    isAdmin: boolean,
    roleId: number,
    menu: Menu,
    findAccess: (roleId: MenuRoleId, menu: Menu) => MenuAccess,
): boolean {
    if (isAdmin) {
        return true
    }
    return isMenuRole(roleId) && findAccess(roleId, menu).enabled
}

/** 권한 하나에 메뉴 하나가 켜져 있는지. */
export class MenuAccess {
    role_id: MenuRoleId
    menu: Menu
    enabled: boolean

    constructor(fields: Fields<MenuAccess>) {
        this.role_id = fields.role_id
        this.menu = fields.menu
        this.enabled = fields.enabled
    }

    static createDefault(roleId: MenuRoleId, menu: Menu): MenuAccess {
        return new MenuAccess({ role_id: roleId, menu, enabled: DEFAULTS[menu][roleId] })
    }

    /** 값을 바꾸고, 실제로 바뀌었는지 반환한다. */
    update(enabled: boolean): boolean {
        const changed = this.enabled !== enabled
        this.enabled = enabled
        return changed
    }
}

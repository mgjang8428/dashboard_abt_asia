import { api } from '../../api/api.ts'
import type { MenuKey } from '../../main/model/menu.ts'

/** 권한 하나의 메뉴 설정. true면 그 권한이 메뉴를 본다. */
export interface RoleMenuAccess {
  role_id: number
  /** 권한의 이름. 권한 탭에 없으면 null. */
  name: string | null
  menus: Record<MenuKey, boolean>
}

export async function getMenuAccess(): Promise<RoleMenuAccess[]> {
  return (await api.get<{ roles: RoleMenuAccess[] }>('/admin/menu-access')).data.roles
}

/** 메뉴 하나를 켜거나 끄고, 바뀐 전체를 받는다. */
export async function updateMenuAccess(roleId: number, menu: MenuKey, enabled: boolean): Promise<RoleMenuAccess[]> {
  const body = { role_id: roleId, menu, enabled }
  return (await api.put<{ roles: RoleMenuAccess[] }>('/admin/menu-access', body)).data.roles
}

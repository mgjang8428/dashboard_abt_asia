import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { MENUS, type MenuKey } from '../../../../model/menu.ts'
import type { RoleMenuAccess } from '../../../../model/admin/menuAccessApi.ts'
import { createMenuAccessStore } from '../../../../store/admin/menuAccessStore.ts'

/** 권한 하나의 스위치 묶음. */
export function toRoleGroup({ role_id, name, menus }: RoleMenuAccess) {
  return {
    roleId: role_id,
    title: name ?? `권한 ${role_id}번`,
    switches: MENUS.map(({ key, label }) => ({ key, label, checked: menus[key] })),
  }
}

/** 권한별 메뉴 화면의 상태와 동작. */
export function useMenuAccess() {
  const [store] = useState(createMenuAccessStore)
  const loadState = useStore(store, (s) => s.loadState)
  const roles = useStore(store, (s) => s.roles)
  const saving = useStore(store, (s) => s.saving)
  const saveError = useStore(store, (s) => s.saveError)

  useEffect(() => {
    void store.getState().load()
  }, [store])

  return {
    loadState,
    groups: roles.map(toRoleGroup),
    saving,
    saveError,
    retry: () => void store.getState().load(),
    toggle: (roleId: number, menu: MenuKey) => void store.getState().toggle(roleId, menu),
  }
}

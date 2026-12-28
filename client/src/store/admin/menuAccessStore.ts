import { createStore } from 'zustand/vanilla'
import type { MenuKey } from '../../model/menu.ts'
import { getMenuAccess, updateMenuAccess, type RoleMenuAccess } from '../../model/admin/menuAccessApi.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'

export interface MenuAccessState {
  loadState: 'loading' | 'error' | 'ready'
  /** 불러오기 전에는 빈 배열. */
  roles: RoleMenuAccess[]
  saving: boolean
  saveError: string | null
  /** 메뉴 설정을 불러온다. 다시 시도에도 쓴다. */
  load: () => Promise<void>
  /** 스위치 하나를 뒤집어 바로 저장한다. */
  toggle: (roleId: number, menu: MenuKey) => Promise<void>
}

/** 권한별 메뉴 화면의 상태와 동작. 화면마다 하나씩 만든다. */
export function createMenuAccessStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let loadRequest = 0

  return createStore<MenuAccessState>()((set, get) => ({
    loadState: 'loading',
    roles: [],
    saving: false,
    saveError: null,

    async load() {
      const request = ++loadRequest
      set({ loadState: 'loading', roles: [], saveError: null })
      try {
        const roles = await getMenuAccess()
        if (request !== loadRequest) return
        set({ loadState: 'ready', roles })
      } catch (error) {
        if (request !== loadRequest) return
        console.error(error)
        set({ loadState: 'error' })
      }
    },

    async toggle(roleId, menu) {
      const { roles, saving } = get()
      const role = roles.find(({ role_id }) => role_id === roleId)
      if (!role || saving) return
      const enabled = !role.menus[menu]
      const next = roles.map((item) => (item === role ? { ...role, menus: { ...role.menus, [menu]: enabled } } : item))
      set({ roles: next, saving: true, saveError: null })
      try {
        set({ roles: await updateMenuAccess(roleId, menu, enabled), saving: false })
      } catch (error) {
        console.error(error)
        set({ roles, saving: false, saveError: toErrorMessage(error) })
      }
    },
  }))
}

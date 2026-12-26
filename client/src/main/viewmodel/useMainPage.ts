import { useState } from 'react'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import { visibleMenus, type MenuKey } from '../model/menu.ts'

export type MainPageKey = MenuKey | 'admin'

/** 로그인한 뒤 화면의 상태와 동작. 주소 없이 상태로 화면을 바꾼다. */
export function useMainPage() {
  const me = useAuthStore((state) => state.me)
  const logout = useAuthStore((state) => state.logout)
  /** 고른 화면. null이면 처음 화면이다. */
  const [selected, setSelected] = useState<MainPageKey | null>(null)
  const tabs = visibleMenus(me?.menus ?? [])

  return {
    me,
    logout,
    /** 볼 수 있는 메뉴의 탭. */
    tabs,
    /** 보여줄 화면. 처음 화면은 볼 수 있는 첫 메뉴이고, 볼 수 있는 메뉴가 없으면 null. */
    page: selected ?? tabs[0]?.key ?? null,
    openPage: (page: MainPageKey) => setSelected(page),
    goHome: () => setSelected(null),
    openAdmin: () => setSelected('admin'),
  }
}

import { create } from 'zustand'
import { visibleMenus, type MenuKey } from '../model/menu.ts'
import { useAuthStore } from './auth/authStore.ts'

export type PageKey = MenuKey | 'admin'

interface NavigationState {
  /** 고른 화면. null이면 처음 화면이다. */
  selected: PageKey | null
  openPage: (page: PageKey) => void
  goHome: () => void
}

/** 로그인한 뒤 고른 화면. 주소 없이 상태로 화면을 바꾼다. */
export const useNavigationStore = create<NavigationState>()((set) => ({
  selected: null,
  openPage: (page) => set({ selected: page }),
  goHome: () => set({ selected: null }),
}))

/** 보여줄 화면. 처음 화면은 볼 수 있는 첫 메뉴이고, 볼 수 있는 메뉴가 없으면 null. */
export function useCurrentPage(): PageKey | null {
  const selected = useNavigationStore((state) => state.selected)
  const me = useAuthStore((state) => state.me)
  return selected ?? visibleMenus(me?.menus ?? [])[0]?.key ?? null
}

// 로그아웃하거나 세션이 끝나면 다시 로그인했을 때 처음 화면이 열리게 한다
useAuthStore.subscribe((state, previous) => {
  if (previous.status === 'loggedIn' && state.status !== 'loggedIn') {
    useNavigationStore.getState().goHome()
  }
})

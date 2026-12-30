import type { Me } from '../../model/auth/authApi.ts'
import { displayName } from '../../model/displayName.ts'
import { visibleMenus } from '../../model/menu.ts'
import { useAuthStore } from '../../store/auth/authStore.ts'
import { useCurrentPage, useNavigationStore } from '../../store/navigationStore.ts'

/** 머리글의 이름 자리에 보여줄 값. */
export function toUserName(me: Me | null): string {
  return displayName(me?.employee?.name, me?.email ?? '')
}

/** 로그인한 뒤 화면의 머리글과 탭이 쓰는 상태와 동작. */
export function useMainLayout() {
  const me = useAuthStore((state) => state.me)
  const logout = useAuthStore((state) => state.logout)
  const openPage = useNavigationStore((state) => state.openPage)
  const goHome = useNavigationStore((state) => state.goHome)
  const page = useCurrentPage()

  return {
    me,
    userName: toUserName(me),
    logout,
    /** 볼 수 있는 메뉴의 탭. */
    tabs: visibleMenus(me?.menus ?? []),
    page,
    openPage,
    goHome,
    openAdmin: () => openPage('admin'),
  }
}

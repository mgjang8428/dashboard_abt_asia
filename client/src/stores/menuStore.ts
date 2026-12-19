import { create } from 'zustand'
import { useUserStore, type Role } from './userStore.ts'

/** 전체 메뉴와 각 메뉴를 볼 수 있는 권한. */
const menus: { name: string; roles: Role[] }[] = [
  { name: '경영 대시보드', roles: ['대표', 'C레벨'] },
  { name: '채용', roles: ['대표', 'C레벨', '파트장'] },
  { name: '인사 정보', roles: ['대표', 'C레벨', '파트장', '일반'] },
]

/** 해당 권한에게 보이는 메뉴 이름 목록. */
export function getMenus(role: Role): string[] {
  return menus.filter((menu) => menu.roles.includes(role)).map((menu) => menu.name)
}

interface MenuState {
  /** 선택된 메뉴. 아직 선택하지 않았으면 null. */
  selected: string | null
  select: (menu: string) => void
  /** 선택을 초기 상태(null)로 되돌린다. */
  reset: () => void
}

/** 메인 페이지에서 선택된 메뉴를 관리한다. Menu와 Content가 함께 쓴다. */
export const useMenuStore = create<MenuState>()((set) => ({
  selected: null,
  select: (menu) => set({ selected: menu }),
  reset: () => set({ selected: null }),
}))

/** 권한이 바뀌어 선택된 메뉴가 더 이상 보이지 않으면 선택을 초기화한다. */
useUserStore.subscribe((state) => {
  const { selected, reset } = useMenuStore.getState()
  if (selected !== null && !getMenus(state.role).includes(selected)) {
    reset()
  }
})

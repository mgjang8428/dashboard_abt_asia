import { create } from 'zustand'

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

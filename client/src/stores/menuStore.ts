import { create } from 'zustand'
import { applicantRoles, useUserStore, type Role } from './userStore.ts'

/** 대분류 메뉴. */
export interface MenuItem {
  name: string
  /** 이 메뉴를 볼 수 있는 권한. */
  roles: Role[]
  /** 소메뉴 이름 목록. 비어 있으면 소메뉴 없이 대분류를 누르면 바로 선택된다. */
  subs: string[]
}

/** 임시 소메뉴. 실제 소메뉴가 정해지지 않은 메뉴에 쓴다. */
const tempSubs = ['소메뉴 1', '소메뉴 2', '소메뉴 3']

/** 전체 메뉴. */
const menus: MenuItem[] = [
  { name: '경영 대시보드', roles: ['관리자', '대표', 'C레벨'], subs: [] },
  { name: '채용', roles: ['관리자', '대표', 'C레벨', '파트장', '일반', '면접 초대 직원'], subs: ['공고 목록'] },
  { name: '인사 정보', roles: ['관리자', '대표', 'C레벨', '파트장', '일반'], subs: tempSubs },
]

/** 해당 권한에게 보이는 메뉴 목록. */
export function getMenus(role: Role): MenuItem[] {
  return menus.filter((menu) => menu.roles.includes(role))
}

/**
 * 선택된 메뉴: 대분류와 소메뉴. 소메뉴가 없는 대분류면 sub는 null.
 * 메뉴에 없는 화면도 선택할 수 있다. 예: 공고 목록의 버튼으로만 들어가는 '채용 > 지원자 목록'.
 */
export interface SelectedMenu {
  menu: string
  sub: string | null
}

interface MenuState {
  /** 선택된 메뉴. 아직 선택하지 않았으면 null. */
  selected: SelectedMenu | null
  select: (menu: string, sub: string | null) => void
  /** 선택을 초기 상태(null)로 되돌린다. */
  reset: () => void
}

/** 메인 페이지에서 선택된 메뉴를 관리한다. Menu와 Content가 함께 쓴다. */
export const useMenuStore = create<MenuState>()((set) => ({
  selected: null,
  select: (menu, sub) => set({ selected: { menu, sub } }),
  reset: () => set({ selected: null }),
}))

/**
 * 권한이 바뀌어 선택된 메뉴가 더 이상 보이지 않으면 선택을 초기화한다.
 * 지원자 목록을 보다가 지원자를 볼 수 없는 권한이 되면 공고 목록으로 돌아간다.
 */
useUserStore.subscribe((state) => {
  const { selected, reset, select } = useMenuStore.getState()
  if (selected === null) return
  if (!getMenus(state.role).some((menu) => menu.name === selected.menu)) {
    reset()
  } else if (selected.menu === '채용' && selected.sub === '지원자 목록' && !applicantRoles.includes(state.role)) {
    select('채용', '공고 목록')
  }
})

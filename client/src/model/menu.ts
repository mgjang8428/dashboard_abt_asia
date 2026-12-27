/** 권한별로 켜고 끄는 메뉴. 메인 화면의 탭을 놓는 순서대로 둔다. */
export const MENUS = [
  { key: 'recruit', label: '채용 공고' },
  { key: 'dashboard', label: '대시보드' },
] as const

export type MenuKey = (typeof MENUS)[number]['key']

/** 볼 수 있는 메뉴만 정해진 순서로 돌려준다. 모르는 이름은 무시한다. */
export function visibleMenus(keys: readonly string[]) {
  return MENUS.filter(({ key }) => keys.includes(key))
}

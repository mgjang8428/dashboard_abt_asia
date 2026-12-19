import { useRouteStore } from '../../stores/routeStore.ts'
import { useMenuStore } from '../../stores/menuStore.ts'

/** 지금 보고 있는 화면 이름. 예: 로그인, 채용 > 공고 목록 */
export function useScreenName(): string {
  const page = useRouteStore((state) => state.page)
  const selectedMenu = useMenuStore((state) => state.selected)
  if (page === 'login') return '로그인'
  if (!selectedMenu) return '메인 (메뉴 선택 전)'
  return [selectedMenu.menu, selectedMenu.sub].filter(Boolean).join(' > ')
}

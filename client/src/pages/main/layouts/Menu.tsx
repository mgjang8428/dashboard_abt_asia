import { getMenus, useMenuStore } from '../../../stores/menuStore.ts'
import { useUserStore } from '../../../stores/userStore.ts'

/** 헤더 아래 메뉴. 권한에 맞는 메뉴만 보인다. 메뉴가 많으면 가로로 스크롤된다. 선택된 메뉴에는 로고 색(#9E1F24) 밑줄이 생긴다. */
function Menu() {
  const selected = useMenuStore((state) => state.selected)
  const select = useMenuStore((state) => state.select)
  const role = useUserStore((state) => state.role)
  const menus = getMenus(role)

  return (
    <nav className="flex gap-2 overflow-x-auto border-b border-gray-200 bg-white px-6 pb-2">
      {menus.map((menu) => (
        <button
          key={menu}
          type="button"
          onClick={() => select(menu)}
          className={`shrink-0 whitespace-nowrap rounded-none border-b-2 bg-transparent px-5 py-3 text-base text-gray-700 hover:bg-gray-100 ${
            selected === menu ? 'border-[#9E1F24]' : 'border-transparent'
          }`}
        >
          {menu}
        </button>
      ))}
    </nav>
  )
}

export default Menu

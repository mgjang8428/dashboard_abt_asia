import { useState } from 'react'
import { getMenus, useMenuStore } from '../../../stores/menuStore.ts'
import { useUserStore } from '../../../stores/userStore.ts'

/**
 * 헤더 아래 메뉴. 권한에 맞는 대분류만 보이고, 메뉴가 많으면 가로로 스크롤된다.
 * 대분류를 누르면 아래에 소메뉴 줄이 열린다. 소메뉴가 없는 대분류는 누르면 바로 선택된다. 소메뉴 줄은 Content 위에 겹쳐 떠서 Content를 밀어내지 않는다.
 * 소메뉴를 누르면 선택되고, 선택된 대분류와 소메뉴에는 로고 색(#9E1F24) 표시가 생긴다.
 */
function Menu() {
  const selected = useMenuStore((state) => state.selected)
  const select = useMenuStore((state) => state.select)
  const role = useUserStore((state) => state.role)
  const menus = getMenus(role)
  /** 소메뉴 줄이 열린 대분류. */
  const [openName, setOpenName] = useState<string | null>(null)
  const openMenu = menus.find((menu) => menu.name === openName)

  return (
    <div className="relative">
      <nav id="menu" className="flex gap-2 overflow-x-auto border-b border-gray-200 bg-white px-6 pb-2">
        {menus.map((menu) => (
          <button
            key={menu.name}
            type="button"
            onClick={() => {
              if (menu.subs.length === 0) {
                // 소메뉴가 없으면 바로 선택한다.
                select(menu.name, null)
                setOpenName(null)
              } else {
                setOpenName(openName === menu.name ? null : menu.name)
              }
            }}
            aria-expanded={openName === menu.name}
            className={`shrink-0 whitespace-nowrap rounded-none border-b-2 px-5 py-3 text-base text-gray-700 hover:bg-gray-100 ${
              selected?.menu === menu.name ? 'border-[#9E1F24]' : 'border-transparent'
            } ${openName === menu.name ? 'bg-gray-100' : 'bg-transparent'}`}
          >
            {menu.name}
          </button>
        ))}
      </nav>

      {/* 소메뉴 줄. absolute라서 Content를 밀어내지 않고 위에 겹친다. */}
      {openMenu && (
        <div className="absolute top-full right-0 left-0 flex gap-2 overflow-x-auto border-b border-gray-200 bg-white px-6 py-2 shadow-md">
          {openMenu.subs.map((sub) => {
            const active = selected?.menu === openMenu.name && selected.sub === sub
            return (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  select(openMenu.name, sub)
                  setOpenName(null)
                }}
                className={`shrink-0 whitespace-nowrap bg-transparent hover:bg-gray-100 ${
                  active ? 'font-semibold text-[#9E1F24]' : 'text-gray-700'
                }`}
              >
                {sub}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Menu

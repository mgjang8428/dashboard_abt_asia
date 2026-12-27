// Tailwind가 찾을 수 있게 class는 전체 문자열로 적는다
const buttonClassNames = {
  blue: 'bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-blue-50 aria-[current=page]:font-semibold aria-[current=page]:text-blue-700',
  gray: 'bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-gray-100 aria-[current=page]:font-semibold',
}

interface Props<K extends string> {
  label: string
  menus: readonly { key: K; label: string }[]
  /** 고른 메뉴. 목록에 없거나 null이면 아무것도 표시하지 않는다. */
  selected: string | null
  onSelect: (key: K) => void
  /** 고른 메뉴의 색. */
  color: keyof typeof buttonClassNames
}

/** 메뉴 버튼을 가로로 늘어놓은 줄. */
function MenuTabs<K extends string>({ label, menus, selected, onSelect, color }: Props<K>) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b border-gray-200 bg-white px-6 py-2">
      {menus.map((menu) => (
        <button
          key={menu.key}
          type="button"
          onClick={() => onSelect(menu.key)}
          aria-current={selected === menu.key ? 'page' : undefined}
          className={buttonClassNames[color]}
        >
          {menu.label}
        </button>
      ))}
    </nav>
  )
}

export default MenuTabs

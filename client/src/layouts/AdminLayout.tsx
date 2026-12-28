import type { ReactNode } from 'react'
import Content from './components/Content.tsx'
import MenuTabs from './components/MenuTabs.tsx'

interface Props<K extends string> {
  menus: readonly { key: K; label: string }[]
  /** 고른 메뉴. */
  selected: K
  onSelect: (key: K) => void
  children: ReactNode
}

/** 관리 화면의 틀. 관리 메뉴는 고정된 머리글과 탭 바로 아래에 고정하고, 그 아래에 내용을 둔다. */
function AdminLayout<K extends string>({ menus, selected, onSelect, children }: Props<K>) {
  return (
    <>
      <div className="sticky top-(--top-height) z-20">
        <MenuTabs label="관리 메뉴" menus={menus} selected={selected} onSelect={onSelect} color="gray" />
      </div>
      <Content>{children}</Content>
    </>
  )
}

export default AdminLayout

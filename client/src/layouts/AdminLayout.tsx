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

/** 관리 화면의 틀. 위쪽 관리 메뉴 아래에 내용을 둔다. */
function AdminLayout<K extends string>({ menus, selected, onSelect, children }: Props<K>) {
  return (
    <>
      <MenuTabs label="관리 메뉴" menus={menus} selected={selected} onSelect={onSelect} color="gray" />
      <Content>{children}</Content>
    </>
  )
}

export default AdminLayout

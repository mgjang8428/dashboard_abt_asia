import type { ReactNode } from 'react'
import Header from './components/Header.tsx'
import MenuTabs from './components/MenuTabs.tsx'
import { useMainLayout } from './hooks/useMainLayout.ts'

/** 로그인하면 보이는 화면의 틀. 머리글과 탭 아래에 내용을 둔다. */
function MainLayout({ children }: { children: ReactNode }) {
  const { me, logout, tabs, page, openPage, goHome, openAdmin } = useMainLayout()

  return (
    <>
      <Header me={me} adminSelected={page === 'admin'} onHome={goHome} onAdmin={openAdmin} onLogout={logout} />
      {tabs.length > 0 && <MenuTabs label="화면" menus={tabs} selected={page} onSelect={openPage} color="blue" />}
      {children}
    </>
  )
}

export default MainLayout

import type { ReactNode } from 'react'
import Header from './components/Header.tsx'
import MenuTabs from './components/MenuTabs.tsx'
import { useMainLayout } from './hooks/useMainLayout.ts'
import { useTopHeight } from './hooks/useTopHeight.ts'

/** 로그인하면 보이는 화면의 틀. 머리글과 탭은 스크롤해도 위에 고정하고, 그 아래에 내용을 둔다. */
function MainLayout({ children }: { children: ReactNode }) {
  const { me, userName, logout, tabs, page, openPage, goHome, openAdmin } = useMainLayout()
  const topRef = useTopHeight()

  return (
    <>
      {/* 내용의 팝업(z-10)보다 위에 둔다 */}
      <div ref={topRef} className="sticky top-0 z-20">
        <Header me={me} userName={userName} adminSelected={page === 'admin'} onHome={goHome} onAdmin={openAdmin} onLogout={logout} />
        {tabs.length > 0 && <MenuTabs label="화면" menus={tabs} selected={page} onSelect={openPage} color="blue" />}
      </div>
      {children}
    </>
  )
}

export default MainLayout

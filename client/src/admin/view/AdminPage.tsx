import type { ComponentType } from 'react'
import { useAdminPage, type AdminMenu } from '../viewmodel/useAdminPage.ts'
import MenuAccessPage from './MenuAccessPage.tsx'
import SyncPage from './SyncPage.tsx'
import SystemLogPage from './SystemLogPage.tsx'
import SystemSettingPage from './SystemSettingPage.tsx'
import UserManagePage from './UserManagePage.tsx'

const menus: { key: AdminMenu; label: string; Page: ComponentType }[] = [
  { key: 'users', label: '사용자 관리', Page: UserManagePage },
  { key: 'menuAccess', label: '권한별 메뉴', Page: MenuAccessPage },
  { key: 'syncs', label: '직원 데이터 수동 동기화', Page: SyncPage },
  { key: 'logs', label: '시스템 로그', Page: SystemLogPage },
  { key: 'settings', label: '시스템 설정', Page: SystemSettingPage },
]

/** 관리 화면. 위쪽 메뉴로 내용을 바꾼다. */
function AdminPage() {
  const { menu, setMenu } = useAdminPage()
  const { Page } = menus.find(({ key }) => key === menu)!

  return (
    <>
      <nav aria-label="관리 메뉴" className="flex flex-wrap gap-1 border-b border-gray-200 bg-white px-6 py-2">
        {menus.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setMenu(key)}
            aria-current={menu === key ? 'page' : undefined}
            className="bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-gray-100 aria-[current=page]:font-semibold"
          >
            {label}
          </button>
        ))}
      </nav>
      <Page />
    </>
  )
}

export default AdminPage

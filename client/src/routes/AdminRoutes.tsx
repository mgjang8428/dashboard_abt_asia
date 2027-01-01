import type { ComponentType } from 'react'
import AdminLayout from '../layouts/AdminLayout.tsx'
import GeminiTestPage from '../pages/admin/gemini-test/GeminiTestPage.tsx'
import SystemLogPage from '../pages/admin/log/SystemLogPage.tsx'
import MenuAccessPage from '../pages/admin/menu-access/MenuAccessPage.tsx'
import SystemSettingPage from '../pages/admin/setting/SystemSettingPage.tsx'
import SyncPage from '../pages/admin/sync/SyncPage.tsx'
import UserManagePage from '../pages/admin/user/UserManagePage.tsx'
import { useAdminPage, type AdminMenu } from './hooks/useAdminPage.ts'

const menus: { key: AdminMenu; label: string; Page: ComponentType }[] = [
  { key: 'users', label: '사용자 관리', Page: UserManagePage },
  { key: 'menuAccess', label: '권한별 메뉴', Page: MenuAccessPage },
  { key: 'syncs', label: '직원 데이터 수동 동기화', Page: SyncPage },
  { key: 'logs', label: '시스템 로그', Page: SystemLogPage },
  { key: 'settings', label: '시스템 설정', Page: SystemSettingPage },
  // 임시: 명세 0012의 1단계 실험이 끝나면 지운다
  { key: 'geminiTest', label: 'Gemini 읽기 실험 (임시)', Page: GeminiTestPage },
]

/** 고른 관리 메뉴로 관리 화면을 정한다. */
function AdminRoutes() {
  const { menu, setMenu } = useAdminPage()
  const { Page } = menus.find(({ key }) => key === menu)!

  return (
    <AdminLayout menus={menus} selected={menu} onSelect={setMenu}>
      <Page />
    </AdminLayout>
  )
}

export default AdminRoutes

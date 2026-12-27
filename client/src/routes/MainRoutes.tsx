import AdminPage from '../admin/view/AdminPage.tsx'
import MainLayout from '../layouts/MainLayout.tsx'
import DashboardPage from '../pages/dashboard/DashboardPage.tsx'
import RecruitPage from '../recruit/view/RecruitPage.tsx'
import { useAuthStore } from '../store/auth/authStore.ts'
import { useCurrentPage } from '../store/navigationStore.ts'

/** 로그인한 뒤 고른 메뉴로 화면을 정한다. */
function MainRoutes() {
  const isAdmin = useAuthStore((state) => state.me?.is_admin)
  const page = useCurrentPage()

  return (
    <MainLayout>
      {page === 'recruit' && <RecruitPage />}
      {page === 'dashboard' && <DashboardPage />}
      {page === 'admin' && isAdmin && <AdminPage />}
      {page === null && (
        <main className="p-6">
          <p className="text-sm text-gray-500">볼 수 있는 메뉴가 없습니다. 담당자에게 문의해 주세요</p>
        </main>
      )}
    </MainLayout>
  )
}

export default MainRoutes

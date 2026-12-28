import Content from '../layouts/components/Content.tsx'
import MainLayout from '../layouts/MainLayout.tsx'
import DashboardPage from '../pages/dashboard/DashboardPage.tsx'
import RecruitPage from '../pages/recruit/RecruitPage.tsx'
import { useAuthStore } from '../store/auth/authStore.ts'
import { useCurrentPage } from '../store/navigationStore.ts'
import AdminRoutes from './AdminRoutes.tsx'

/** 로그인한 뒤 고른 메뉴로 화면을 정한다. */
function MainRoutes() {
  const isAdmin = useAuthStore((state) => state.me?.is_admin)
  const page = useCurrentPage()

  return (
    <MainLayout>
      {page === 'recruit' && (
        <Content>
          <RecruitPage />
        </Content>
      )}
      {page === 'dashboard' && (
        <Content>
          <DashboardPage />
        </Content>
      )}
      {page === 'admin' && isAdmin && <AdminRoutes />}
      {page === null && (
        <Content>
          <p className="text-sm text-gray-500">볼 수 있는 메뉴가 없습니다. 담당자에게 문의해 주세요</p>
        </Content>
      )}
    </MainLayout>
  )
}

export default MainRoutes

import ErrorPage from '../pages/auth/error/ErrorPage.tsx'
import LoadingPage from '../pages/auth/loading/LoadingPage.tsx'
import LoginPage from '../pages/auth/login/LoginPage.tsx'
import { useAuthStore } from '../store/auth/authStore.ts'
import MainRoutes from './MainRoutes.tsx'

/** 로그인 상태로 화면을 고른다. */
function AppRoutes() {
  const status = useAuthStore((state) => state.status)

  switch (status) {
    case 'checking':
      return <LoadingPage />
    case 'loggedOut':
      return <LoginPage />
    case 'loggedIn':
      return <MainRoutes />
    case 'error':
      return <ErrorPage />
  }
}

export default AppRoutes

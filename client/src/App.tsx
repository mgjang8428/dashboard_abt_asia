import ErrorPage from './auth/view/ErrorPage.tsx'
import LoadingPage from './auth/view/LoadingPage.tsx'
import LoginPage from './auth/view/LoginPage.tsx'
import { useAuthStore } from './auth/viewmodel/authStore.ts'
import MainPage from './main/view/MainPage.tsx'

function App() {
  const status = useAuthStore((state) => state.status)

  switch (status) {
    case 'checking':
      return <LoadingPage />
    case 'loggedOut':
      return <LoginPage />
    case 'loggedIn':
      return <MainPage />
    case 'error':
      return <ErrorPage />
  }
}

export default App

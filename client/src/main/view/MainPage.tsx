import { useAuthStore } from '../../auth/viewmodel/authStore.ts'
import logo from '../../images/logo.avif'

/** 로그인하면 보이는 화면. 메뉴와 내용은 아직 없다. */
function MainPage() {
  const me = useAuthStore((state) => state.me)
  const logout = useAuthStore((state) => state.logout)

  return (
    <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-6 py-3">
      <img src={logo} alt="로고" className="h-5 w-auto" />
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex min-w-0 flex-col text-right leading-tight">
          <span className="truncate font-medium text-gray-900">{me?.employee?.name ?? me?.email} 님</span>
          <span className="truncate text-xs text-gray-500">{me?.email}</span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="shrink-0 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          로그아웃
        </button>
      </div>
    </header>
  )
}

export default MainPage

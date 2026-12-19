import logo from '../../../images/logo.avif'
import { useUserStore } from '../../../stores/userStore.ts'
import { useMenuStore } from '../../../stores/menuStore.ts'
import { useRouteStore } from '../../../stores/routeStore.ts'
import Notifications from './components/Notifications.tsx'

/** 메인 페이지 상단 헤더. 왼쪽에 로고, 오른쪽에 알림, 접속한 유저, 권한, 로그아웃 버튼을 보여준다. */
function Header() {
  const name = useUserStore((state) => state.name)
  const email = useUserStore((state) => state.email)
  const role = useUserStore((state) => state.role)
  const resetMenu = useMenuStore((state) => state.reset)
  const navigate = useRouteStore((state) => state.navigate)

  /** 로그아웃: 브라우저 기본 확인 창으로 묻고, 확인하면 메뉴 선택을 초기화하고 로그인 화면으로 이동한다. */
  const logout = () => {
    if (!window.confirm('로그아웃 하시겠습니까?')) return
    resetMenu()
    navigate('login')
  }

  return (
    <header className="flex h-20 items-center justify-between border-b border-gray-200 bg-white px-6">
      <img src={logo} alt="로고" className="h-8 w-auto" />

      <div className="flex items-center gap-6">
        <Notifications />
        <div className="flex flex-col leading-tight">
          <span className="font-medium text-gray-900">{name} 님</span>
          <span className="text-xs text-gray-500">{email}</span>
        </div>
        <span className="rounded-md bg-gray-100 px-2 py-0.5 text-sm text-gray-700">{role}</span>
        <button
          type="button"
          onClick={logout}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          로그아웃
        </button>
      </div>
    </header>
  )
}

export default Header

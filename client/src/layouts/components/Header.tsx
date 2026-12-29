import logo from '../../images/logo.avif'
import { displayName } from '../../model/displayName.ts'
import type { Me } from '../../model/auth/authApi.ts'

interface Props {
  me: Me | null
  /** 관리 화면을 보고 있는지. */
  adminSelected: boolean
  onHome: () => void
  onAdmin: () => void
  onLogout: () => void
}

/** 로고, 관리 버튼, 로그인한 사람, 로그아웃이 있는 머리글. */
function Header({ me, adminSelected, onHome, onAdmin, onLogout }: Props) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-6 py-3">
      <button
        type="button"
        onClick={onHome}
        aria-label="처음 화면"
        className="shrink-0 bg-transparent p-0 hover:bg-transparent"
      >
        <img src={logo} alt="로고" className="h-5 w-auto" />
      </button>
      <div className="flex min-w-0 items-center gap-4">
        {me?.is_admin && (
          <button
            type="button"
            onClick={onAdmin}
            aria-current={adminSelected ? 'page' : undefined}
            className="shrink-0 bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-gray-100"
          >
            관리
          </button>
        )}
        <div className="flex min-w-0 flex-col text-right leading-tight">
          <span className="flex min-w-0 items-center justify-end gap-1.5">
            <span className="truncate font-medium text-gray-900">{displayName(me?.employee?.name, me?.email ?? '')} 님</span>
            {me?.role_name && (
              <span className="shrink-0 rounded-xs bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-700">
                {me.role_name}
              </span>
            )}
          </span>
          <span className="truncate text-xs text-gray-500">{me?.email}</span>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="shrink-0 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          로그아웃
        </button>
      </div>
    </header>
  )
}

export default Header

import type { ReactNode } from 'react'
import logo from '../images/logo.avif'
import { useMainLayout } from './useMainLayout.ts'

/** 로그인하면 보이는 화면의 틀. 머리글과 탭 아래에 내용을 둔다. */
function MainLayout({ children }: { children: ReactNode }) {
  const { me, logout, tabs, page, openPage, goHome, openAdmin } = useMainLayout()

  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-6 py-3">
        <button
          type="button"
          onClick={goHome}
          aria-label="처음 화면"
          className="shrink-0 bg-transparent p-0 hover:bg-transparent"
        >
          <img src={logo} alt="로고" className="h-5 w-auto" />
        </button>
        <div className="flex min-w-0 items-center gap-4">
          {me?.is_admin && (
            <button
              type="button"
              onClick={openAdmin}
              aria-current={page === 'admin' ? 'page' : undefined}
              className="shrink-0 bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-gray-100"
            >
              관리
            </button>
          )}
          <div className="flex min-w-0 flex-col text-right leading-tight">
            <span className="flex min-w-0 items-center justify-end gap-1.5">
              <span className="truncate font-medium text-gray-900">{me?.employee?.name ?? me?.email} 님</span>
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
            onClick={logout}
            className="shrink-0 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            로그아웃
          </button>
        </div>
      </header>
      {tabs.length > 0 && (
        <nav aria-label="화면" className="flex flex-wrap gap-1 border-b border-gray-200 bg-white px-6 py-2">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => openPage(key)}
              aria-current={page === key ? 'page' : undefined}
              className="bg-transparent px-3 text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-blue-50 aria-[current=page]:font-semibold aria-[current=page]:text-blue-700"
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {children}
    </>
  )
}

export default MainLayout

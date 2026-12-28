import type { ReactNode } from 'react'
import logo from '../images/logo.avif'

/** 로그인 전 화면들이 함께 쓰는, 로고와 제목이 있는 카드. */
function AuthLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-12 rounded-lg bg-white px-10 py-20 text-center shadow-sm">
        <div className="flex flex-col items-center gap-3">
          <img src={logo} alt="로고" className="mb-5 h-8 w-auto" />
          <h3>인사 통합 대시보드</h3>
        </div>
        {children}
      </div>
      {footer}
    </main>
  )
}

export default AuthLayout

import logo from '../images/logo.avif'
import { useRouteStore } from '../stores/routeStore.ts'

/** 로그인 페이지. 프로토타입이므로 실제 로그인은 하지 않고 메인 페이지로 이동만 한다. */
function Login() {
  const navigate = useRouteStore((state) => state.navigate)

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div id="login-card" className="flex w-full max-w-sm flex-col items-center gap-12 rounded-lg bg-white px-10 py-20 shadow-sm">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src={logo} alt="로고" className="mb-5 h-8 w-auto" />
          <h3>인사 통합 대시보드</h3>
          <p className="text-sm text-gray-500">초대받은 회사 계정으로 로그인해 주세요.</p>
        </div>

        <button
          type="button"
          onClick={() => navigate('main')}
          className="flex w-full items-center justify-center gap-3 border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          <GoogleIcon />
          Google로 로그인
        </button>
      </div>

      <small>로그인 불가 시 담당자에게 문의 바랍니다.</small>
    </main>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default Login

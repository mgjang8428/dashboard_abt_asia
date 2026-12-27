import { useAuthStore } from '../../../store/auth/authStore.ts'
import AuthLayout from '../../../layouts/AuthLayout.tsx'
import GoogleIcon from './components/GoogleIcon.tsx'

function LoginPage() {
  const loginUrl = useAuthStore((state) => state.loginUrl)
  const message = useAuthStore((state) => state.message)

  return (
    <AuthLayout footer={<small>로그인 불가 시 담당자에게 문의 바랍니다.</small>}>
      <div className="flex w-full flex-col gap-6">
        {message ? (
          <p role="alert" className="text-sm break-words text-red-600">{message}</p>
        ) : (
          <p className="text-sm text-gray-500">초대받은 계정으로 로그인해 주세요.</p>
        )}
        {/* GAS 화면은 iframe이라, 링크를 직접 눌러야 창 전체가 Google로 이동할 수 있다 */}
        <a
          href={loginUrl ?? undefined}
          target="_top"
          aria-disabled={!loginUrl}
          className="flex w-full items-center justify-center gap-3 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:no-underline aria-disabled:cursor-wait aria-disabled:opacity-50"
        >
          <GoogleIcon />
          Google로 로그인
        </a>
      </div>
    </AuthLayout>
  )
}

export default LoginPage

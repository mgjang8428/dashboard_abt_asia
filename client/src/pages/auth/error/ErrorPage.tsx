import { useAuthStore } from '../../../store/auth/authStore.ts'
import AuthLayout from '../../../layouts/AuthLayout.tsx'

function ErrorPage() {
  const start = useAuthStore((state) => state.start)

  return (
    <AuthLayout>
      <div className="flex w-full flex-col gap-6">
        <p role="alert" className="text-sm text-red-600">불러오지 못했습니다</p>
        <button type="button" onClick={start}>다시 시도</button>
      </div>
    </AuthLayout>
  )
}

export default ErrorPage

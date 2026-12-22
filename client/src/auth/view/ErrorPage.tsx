import { useAuthStore } from '../viewmodel/authStore.ts'
import AuthCard from './AuthCard.tsx'

function ErrorPage() {
  const start = useAuthStore((state) => state.start)

  return (
    <AuthCard>
      <div className="flex w-full flex-col gap-6">
        <p role="alert" className="text-sm text-red-600">불러오지 못했습니다</p>
        <button type="button" onClick={start}>다시 시도</button>
      </div>
    </AuthCard>
  )
}

export default ErrorPage

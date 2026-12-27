import AuthLayout from '../../../layouts/AuthLayout.tsx'

function LoadingPage() {
  return (
    <AuthLayout>
      <div role="status" className="flex flex-col items-center gap-3 text-sm text-gray-500">
        <span className="size-6 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
        확인하고 있습니다
      </div>
    </AuthLayout>
  )
}

export default LoadingPage

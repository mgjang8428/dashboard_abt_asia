import { useState } from 'react'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'

/** 로그인한 뒤 화면의 상태와 동작. 주소 없이 상태로 화면을 바꾼다. */
export function useMainPage() {
  const me = useAuthStore((state) => state.me)
  const logout = useAuthStore((state) => state.logout)
  const [page, setPage] = useState<'home' | 'admin'>('home')

  return {
    me,
    logout,
    page,
    goHome: () => setPage('home'),
    openAdmin: () => setPage('admin'),
  }
}

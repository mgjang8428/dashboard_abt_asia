import { useState } from 'react'
import { useAuthStore } from '../../auth/viewmodel/authStore.ts'

/** 탭으로 고르는 화면. 위에 놓는 순서대로 둔다. */
export const MAIN_TABS = [
  { key: 'recruit', label: '채용 공고' },
  { key: 'dashboard', label: '대시보드' },
] as const

export type MainPageKey = (typeof MAIN_TABS)[number]['key'] | 'admin'

/** 로그인한 뒤 화면의 상태와 동작. 주소 없이 상태로 화면을 바꾼다. */
export function useMainPage() {
  const me = useAuthStore((state) => state.me)
  const logout = useAuthStore((state) => state.logout)
  const [page, setPage] = useState<MainPageKey>('recruit')

  return {
    me,
    logout,
    page,
    openPage: setPage,
    goHome: () => setPage('recruit'),
    openAdmin: () => setPage('admin'),
  }
}

import { useState } from 'react'

export type AdminMenu = 'users' | 'menuAccess' | 'syncs' | 'logs' | 'settings' | 'geminiTest'

/** 관리 화면에서 고른 메뉴. 처음에는 사용자 관리가 열린다. */
export function useAdminPage() {
  const [menu, setMenu] = useState<AdminMenu>('users')

  return { menu, setMenu }
}

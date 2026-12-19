import { create } from 'zustand'

/** 이동할 수 있는 페이지 목록. 페이지를 추가하면 여기와 App.tsx에 함께 추가한다. */
export type Page = 'login' | 'main'

interface RouteState {
  page: Page
  navigate: (page: Page) => void
}

/** 현재 보여줄 페이지를 관리한다. */
export const useRouteStore = create<RouteState>()((set) => ({
  page: 'login',
  navigate: (page) => set({ page }),
}))

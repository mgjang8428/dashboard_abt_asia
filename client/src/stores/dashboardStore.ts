import { create } from 'zustand'
import { monthlyData } from '../prototype/mockDashboard.ts'

interface DashboardState {
  /** 경영 대시보드에서 보고 있는 달. monthlyData의 위치. 처음에는 이번 달. */
  monthIndex: number
  setMonthIndex: (index: number) => void
}

/** 경영 대시보드 상태를 관리한다. 여러 영역(인원 현황, 인건비 등)이 함께 쓴다. */
export const useDashboardStore = create<DashboardState>()((set) => ({
  monthIndex: monthlyData.length - 1,
  setMonthIndex: (index) => set({ monthIndex: index }),
}))

/** 지금 보고 있는 달의 데이터. */
export function useMonthlyData() {
  const monthIndex = useDashboardStore((state) => state.monthIndex)
  return monthlyData[monthIndex]
}

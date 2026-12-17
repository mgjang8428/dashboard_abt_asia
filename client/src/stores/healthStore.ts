import { create } from 'zustand'
import { api } from '../api/api.ts'

interface HealthState {
  message: string
  checkHealth: () => Promise<void>
}

/** store 예시. 여러 컴포넌트가 함께 쓰는 상태를 기능별 파일로 둔다. */
export const useHealthStore = create<HealthState>()((set) => ({
  message: '아직 호출 안 함',
  checkHealth: async () => {
    set({ message: '호출 중...' })
    try {
      const res = await api.get<string>('/health')
      set({ message: `${res.status}: ${res.data}` })
    } catch (error) {
      set({ message: `실패: ${(error as Error).message}` })
    }
  },
}))

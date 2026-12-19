import { create } from 'zustand'
import { listFeedback, type Feedback } from './feedbackApi.ts'

interface FeedbackState {
  /** 불러온 피드백 전체. 피드백 패널 목록과 손잡이의 미확인 숫자가 함께 쓴다. */
  list: Feedback[]
  loading: boolean
  /** 불러오지 못했을 때의 메시지. 없으면 null. */
  loadError: string | null
  /** 시트에서 피드백 목록을 다시 불러온다. */
  load: () => Promise<void>
  /** 저장·삭제·상태 변경 뒤 목록을 고친다. */
  update: (fn: (list: Feedback[]) => Feedback[]) => void
}

export const useFeedbackStore = create<FeedbackState>()((set) => ({
  list: [],
  loading: true,
  loadError: null,
  load: async () => {
    set({ loading: true, loadError: null })
    try {
      set({ list: await listFeedback() })
    } catch (e) {
      set({ loadError: `불러오지 못했습니다. ${String(e)}` })
    } finally {
      set({ loading: false })
    }
  },
  update: (fn) => set((state) => ({ list: fn(state.list) })),
}))

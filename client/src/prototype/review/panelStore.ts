import { create } from 'zustand'

/** 오른쪽 프로토타입 패널. 피드백과 설계 중 하나만 열린다. */
export type ReviewPanel = 'feedback' | 'design'

interface PanelState {
  /** 열린 패널. 없으면 null. */
  openPanel: ReviewPanel | null
  /** 패널을 연다. 다른 패널이 열려 있으면 그 패널은 닫힌다. 같은 패널을 다시 누르면 닫힌다. */
  toggle: (panel: ReviewPanel) => void
  close: () => void
}

export const usePanelStore = create<PanelState>()((set) => ({
  openPanel: null,
  toggle: (panel) => set((state) => ({ openPanel: state.openPanel === panel ? null : panel })),
  close: () => set({ openPanel: null }),
}))

import { createStore } from 'zustand/vanilla'
import { copyText } from '../../model/recruit/copyText.ts'

export interface ShareState {
  /** manual: 복사가 막혀 직접 복사해야 한다 */
  status: 'idle' | 'copied' | 'manual'
  share: (link: string) => Promise<void>
}

/** 공유 버튼의 상태와 동작. 버튼마다 하나씩 만든다. */
export function createShareStore() {
  return createStore<ShareState>()((set) => ({
    status: 'idle',
    async share(link) {
      set({ status: 'idle' })
      set({ status: (await copyText(link)) ? 'copied' : 'manual' })
    },
  }))
}

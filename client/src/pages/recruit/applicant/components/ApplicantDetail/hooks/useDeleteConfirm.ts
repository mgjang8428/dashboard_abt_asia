import { useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

interface State {
  /** 삭제할지 묻는 중. */
  confirming: boolean
  request: () => void
  cancel: () => void
  confirm: () => void
}

/** 확인한 뒤에만 삭제를 보낸다. */
export function createDeleteConfirmStore(remove: () => void) {
  return createStore<State>()((set, get) => ({
    confirming: false,
    request: () => set({ confirming: true }),
    cancel: () => set({ confirming: false }),
    confirm() {
      if (!get().confirming) return
      set({ confirming: false })
      remove()
    },
  }))
}

export function useDeleteConfirm(remove: () => void) {
  const [store] = useState(() => createDeleteConfirmStore(remove))
  const confirming = useStore(store, (s) => s.confirming)

  return {
    confirming,
    request: () => store.getState().request(),
    cancel: () => store.getState().cancel(),
    confirm: () => store.getState().confirm(),
  }
}

import { useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { toErrorMessage } from '../../../../../model/errorMessage.ts'

/** 제목의 최대 글자 수. server의 규칙과 같다. */
export const MAX_TITLE_LENGTH = 50

interface State {
  title: string
  saving: boolean
  error: string | null
  change: (title: string) => void
  /** 한 번에 하나만 보낸다. 성공하면 close를 부르고, 실패하면 적은 내용을 두고 이유를 남긴다. */
  submit: (close: () => void) => Promise<void>
}

/** 제목이 비었거나 공백뿐이거나 저장하는 중이면 저장할 수 없다. */
const canSave = ({ title, saving }: Pick<State, 'title' | 'saving'>) => !saving && title.trim() !== ''

export function createWidgetFormStore(initialTitle: string, save: (title: string) => Promise<void>) {
  return createStore<State>()((set, get) => ({
    title: initialTitle,
    saving: false,
    error: null,
    change: (title) => set({ title }),
    async submit(close) {
      if (!canSave(get())) return
      set({ saving: true, error: null })
      try {
        await save(get().title)
        set({ saving: false })
        close()
      } catch (error) {
        console.error(error)
        set({ saving: false, error: toErrorMessage(error) })
      }
    },
  }))
}

/** 칸 추가·수정 창의 상태와 동작. */
export function useWidgetForm(initialTitle: string, save: (title: string) => Promise<void>) {
  const [store] = useState(() => createWidgetFormStore(initialTitle, save))
  const title = useStore(store, (s) => s.title)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)

  return {
    title,
    saving,
    error,
    canSave: canSave({ title, saving }),
    /** 화면이 다시 그려지기 전에도 저장 중인지 알 수 있게 store에서 바로 읽는다. */
    isSaving: () => store.getState().saving,
    change: (value: string) => store.getState().change(value),
    submit: (close: () => void) => void store.getState().submit(close),
  }
}

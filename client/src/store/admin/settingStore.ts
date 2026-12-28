import { createStore } from 'zustand/vanilla'
import { getSetting, updateSetting, type Setting } from '../../model/admin/settingApi.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'

export interface SettingState {
  loadState: 'loading' | 'error' | 'ready'
  /** 불러오기 전에는 null. */
  setting: Setting | null
  saving: boolean
  saveError: string | null
  /** 설정을 불러온다. 다시 시도에도 쓴다. */
  load: () => Promise<void>
  /** 스위치 하나를 뒤집어 바로 저장한다. */
  toggle: (key: keyof Setting) => Promise<void>
}

/** 시스템 설정 화면의 상태와 동작. 화면마다 하나씩 만든다. */
export function createSettingStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let loadRequest = 0

  return createStore<SettingState>()((set, get) => ({
    loadState: 'loading',
    setting: null,
    saving: false,
    saveError: null,

    async load() {
      const request = ++loadRequest
      set({ loadState: 'loading', setting: null, saveError: null })
      try {
        const setting = await getSetting()
        if (request !== loadRequest) return
        set({ loadState: 'ready', setting })
      } catch (error) {
        if (request !== loadRequest) return
        console.error(error)
        set({ loadState: 'error' })
      }
    },

    async toggle(key) {
      const { setting, saving } = get()
      if (setting === null || saving) return
      const next = { ...setting, [key]: !setting[key] }
      set({ setting: next, saving: true, saveError: null })
      try {
        set({ setting: await updateSetting(next), saving: false })
      } catch (error) {
        console.error(error)
        set({ setting, saving: false, saveError: toErrorMessage(error) })
      }
    },
  }))
}

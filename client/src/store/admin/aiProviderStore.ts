import { createStore } from 'zustand/vanilla'
import {
  getAiSetting,
  updateAiSetting,
  type AiProvider,
  type AiSetting,
  type AiSettingChange,
} from '../../model/aiProvider.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'

export interface AiProviderState {
  loadState: 'loading' | 'error' | 'ready'
  /** 불러오기 전에는 null. */
  setting: AiSetting | null
  saving: boolean
  saveError: string | null
  /** 설정을 불러온다. 다시 시도에도 쓴다. */
  load: () => Promise<void>
  /** AI 기능 스위치를 뒤집어 바로 저장한다. */
  toggle: () => Promise<void>
  /** AI를 골라 바로 저장한다. 지금 값이나 키가 없는 AI는 무시한다. */
  select: (provider: AiProvider) => Promise<void>
}

/** 시스템 설정 화면의 AI 설정. 화면마다 하나씩 만든다. */
export function createAiProviderStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let loadRequest = 0

  return createStore<AiProviderState>()((set, get) => {
    /** 바꾼 값을 먼저 보여주고 저장한다. 실패하면 되돌린다. */
    async function save(change: AiSettingChange) {
      const { setting, saving } = get()
      if (setting === null || saving) return
      set({ setting: { ...setting, ...change }, saving: true, saveError: null })
      try {
        set({ setting: await updateAiSetting(change), saving: false })
      } catch (error) {
        console.error(error)
        set({ setting, saving: false, saveError: toErrorMessage(error) })
      }
    }

    return {
      loadState: 'loading',
      setting: null,
      saving: false,
      saveError: null,

      async load() {
        const request = ++loadRequest
        set({ loadState: 'loading', setting: null, saveError: null })
        try {
          const setting = await getAiSetting()
          if (request !== loadRequest) return
          set({ loadState: 'ready', setting })
        } catch (error) {
          if (request !== loadRequest) return
          console.error(error)
          set({ loadState: 'error' })
        }
      },

      async toggle() {
        const { setting } = get()
        if (setting === null) return
        await save({ enabled: !setting.enabled })
      },

      async select(provider) {
        const { setting } = get()
        if (setting === null || setting.provider === provider || !setting.available.includes(provider)) return
        await save({ provider })
      },
    }
  })
}

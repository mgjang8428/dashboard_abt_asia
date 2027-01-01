import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { AI_NAMES, isAiEnabled, type AiProvider, type AiSetting } from '../../../../model/aiProvider.ts'
import { createAiProviderStore } from '../../../../store/admin/aiProviderStore.ts'

/** AI 기능이 꺼진 이유 중 먼저 해당하는 하나의 문구. 켜져 있으면 null. */
export function toAiDisabledMessage(setting: AiSetting): string | null {
  if (isAiEnabled(setting)) return null

  const message = 'AI 기능이 비활성화되어 있습니다'
  const { enabled, provider, available } = setting
  if (!enabled) return message
  if (available.length === 0) return `${message}. GAS 스크립트 속성에 API 키를 넣어 주세요`
  if (provider === null) return `${message}. 사용할 AI를 골라 주세요`
  return `${message}. ${AI_NAMES[provider]} API 키가 없습니다. 키를 넣거나 다른 AI를 골라 주세요`
}

/** 시스템 설정 화면의 AI 설정 상태와 동작. */
export function useAiProvider() {
  const [store] = useState(createAiProviderStore)
  const loadState = useStore(store, (s) => s.loadState)
  const setting = useStore(store, (s) => s.setting)
  const saving = useStore(store, (s) => s.saving)
  const saveError = useStore(store, (s) => s.saveError)

  useEffect(() => {
    void store.getState().load()
  }, [store])

  return {
    loadState,
    setting,
    saving,
    saveError,
    disabledMessage: setting && toAiDisabledMessage(setting),
    retry: () => void store.getState().load(),
    toggle: () => void store.getState().toggle(),
    select: (provider: AiProvider) => void store.getState().select(provider),
  }
}

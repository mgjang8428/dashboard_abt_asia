import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { Setting } from '../../../../model/admin/settingApi.ts'
import { createSettingStore } from '../../../../store/admin/settingStore.ts'

/** 시스템 설정 화면의 상태와 동작. */
export function useSystemSetting() {
  const [store] = useState(createSettingStore)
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
    retry: () => void store.getState().load(),
    toggle: (key: keyof Setting) => void store.getState().toggle(key),
  }
}

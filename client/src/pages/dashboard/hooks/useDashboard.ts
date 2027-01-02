import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useAuthStore } from '../../../store/auth/authStore.ts'
import { createWidgetStore } from '../../../store/dashboard/widgetStore.ts'

/** 대시보드 화면의 상태와 동작. 화면을 열 때마다 칸을 새로 불러온다. */
export function useDashboard() {
  const [store] = useState(createWidgetStore)
  const loadState = useStore(store, (s) => s.loadState)
  const loadError = useStore(store, (s) => s.loadError)
  const widgets = useStore(store, (s) => s.widgets)
  const formTarget = useStore(store, (s) => s.formTarget)
  const deleteTarget = useStore(store, (s) => s.deleteTarget)
  const deleting = useStore(store, (s) => s.deleting)
  const deleteError = useStore(store, (s) => s.deleteError)
  const isAdmin = useAuthStore((s) => s.me?.is_admin ?? false)
  const { openForm, closeForm, add, update, askDelete, cancelDelete, confirmDelete } = store.getState()

  useEffect(() => {
    void store.getState().load()
  }, [store])

  return {
    loadState,
    loadError,
    widgets,
    isAdmin,
    formTarget,
    deleteTarget,
    deleting,
    deleteError,
    retry: () => void store.getState().load(),
    openForm,
    closeForm,
    /** 열려 있는 창의 대상에 따라 추가하거나 수정한다. */
    save: (title: string, metricId: string | null) =>
      formTarget === 'new' || !formTarget ? add(title, metricId) : update(formTarget, title, metricId),
    askDelete,
    cancelDelete,
    confirmDelete: () => void confirmDelete(),
  }
}

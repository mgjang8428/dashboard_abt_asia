import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../api/apiError.ts'
import { createWidget, deleteWidget, getWidgets, updateWidget, type Widget } from '../../model/dashboard/widgetApi.ts'

export interface WidgetState {
  loadState: 'loading' | 'error' | 'ready'
  /** 불러오지 못한 이유. */
  loadError: string | null
  widgets: Widget[]
  /** 추가·수정 창의 대상. 추가면 'new', 창이 닫혀 있으면 null. */
  formTarget: Widget | 'new' | null
  /** 삭제할지 묻는 중인 칸. */
  deleteTarget: Widget | null
  /** 삭제를 보내는 중. */
  deleting: boolean
  /** 삭제하지 못한 이유. */
  deleteError: string | null
  /** 칸 목록을 불러온다. 다시 시도에도 쓴다. */
  load: () => Promise<void>
  openForm: (target: Widget | 'new') => void
  closeForm: () => void
  /** 칸을 추가해 맨 뒤에 둔다. 실패하면 에러를 그대로 던진다. */
  add: (title: string, metricId: string | null) => Promise<void>
  /** 제목과 지표를 바꾼다. 실패하면 에러를 그대로 던진다. */
  update: (widget: Widget, title: string, metricId: string | null) => Promise<void>
  askDelete: (widget: Widget) => void
  cancelDelete: () => void
  /** 확인받은 칸을 삭제한다. */
  confirmDelete: () => Promise<void>
}

/** 대시보드 칸의 상태와 동작. 화면마다 하나씩 만든다. */
export function createWidgetStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let latest = 0

  return createStore<WidgetState>()((set, get) => ({
    loadState: 'loading',
    loadError: null,
    widgets: [],
    formTarget: null,
    deleteTarget: null,
    deleting: false,
    deleteError: null,

    async load() {
      const request = ++latest
      set({ loadState: 'loading', loadError: null, widgets: [], deleteError: null })
      try {
        const widgets = await getWidgets()
        if (request !== latest) return
        set({ loadState: 'ready', widgets })
      } catch (error) {
        if (request !== latest) return
        console.error(error)
        const loadError = error instanceof ApiError ? error.message : '대시보드를 불러오지 못했습니다'
        set({ loadState: 'error', loadError })
      }
    },

    openForm(target) {
      if (get().deleting) return
      set({ formTarget: target, deleteError: null })
    },

    closeForm: () => set({ formTarget: null }),

    async add(title, metricId) {
      const added = await createWidget(title, metricId)
      set({ widgets: [...get().widgets, added] })
    },

    async update(widget, title, metricId) {
      const updated = await updateWidget(widget, title, metricId)
      set({ widgets: get().widgets.map((item) => (item.widget_id === updated.widget_id ? updated : item)) })
    },

    askDelete(widget) {
      if (get().deleting) return
      set({ deleteTarget: widget, deleteError: null })
    },

    cancelDelete: () => set({ deleteTarget: null }),

    async confirmDelete() {
      const { deleteTarget, deleting } = get()
      if (!deleteTarget || deleting) return
      set({ deleteTarget: null, deleting: true, deleteError: null })
      try {
        await deleteWidget(deleteTarget)
        set({ widgets: get().widgets.filter((item) => item.widget_id !== deleteTarget.widget_id), deleting: false })
      } catch (error) {
        console.error(error)
        const deleteError = error instanceof ApiError ? error.message : '삭제하지 못했습니다. 다시 시도해 주세요'
        set({ deleting: false, deleteError })
      }
    },
  }))
}

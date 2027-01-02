import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../../../../api/apiError.ts'
import { getMetrics, type MetricOption } from '../../../../../model/dashboard/metricApi.ts'
import { toErrorMessage } from '../../../../../model/errorMessage.ts'

/** 제목의 최대 글자 수. server의 규칙과 같다. */
export const MAX_TITLE_LENGTH = 50

interface State {
  title: string
  /** 고른 지표의 코드. 고르지 않았으면 null. */
  metricId: string | null
  /** 불러온 지표 목록. 불러오는 중이거나 실패했으면 null. */
  metrics: MetricOption[] | null
  /** 지표 목록을 불러오지 못한 이유. */
  metricsError: string | null
  saving: boolean
  error: string | null
  change: (title: string) => void
  /** 선택 칸의 값을 받는다. 빈 문자열은 "고르지 않음"이다. */
  changeMetric: (value: string) => void
  /** 지표 목록을 불러온다. 다시 시도에도 쓴다. */
  loadMetrics: () => Promise<void>
  /** 한 번에 하나만 보낸다. 성공하면 close를 부르고, 실패하면 적은 내용을 두고 이유를 남긴다. */
  submit: (close: () => void) => Promise<void>
}

/** 제목이 비었거나 공백뿐이거나, 지표 목록이 없거나, 저장하는 중이면 저장할 수 없다. */
const canSave = ({ title, metrics, saving }: Pick<State, 'title' | 'metrics' | 'saving'>) =>
  !saving && metrics !== null && title.trim() !== ''

/** 저장된 지표가 불러온 목록에 없으면 그 코드. 그 밖에는 null. */
export function findRemovedMetricId(metrics: MetricOption[] | null, storedId: string | null): string | null {
  return metrics?.every((metric) => metric.metric_id !== storedId) ? storedId : null
}

export function createWidgetFormStore(
  initialTitle: string,
  initialMetricId: string | null,
  save: (title: string, metricId: string | null) => Promise<void>,
) {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let latest = 0

  return createStore<State>()((set, get) => ({
    title: initialTitle,
    metricId: initialMetricId,
    metrics: null,
    metricsError: null,
    saving: false,
    error: null,
    change: (title) => set({ title }),
    changeMetric: (value) => set({ metricId: value || null }),
    async loadMetrics() {
      const request = ++latest
      set({ metrics: null, metricsError: null })
      try {
        const metrics = await getMetrics()
        if (request !== latest) return
        set({ metrics })
      } catch (error) {
        if (request !== latest) return
        console.error(error)
        set({ metricsError: error instanceof ApiError ? error.message : '지표를 불러오지 못했습니다' })
      }
    },
    async submit(close) {
      if (!canSave(get())) return
      set({ saving: true, error: null })
      try {
        await save(get().title, get().metricId)
        set({ saving: false })
        close()
      } catch (error) {
        console.error(error)
        set({ saving: false, error: toErrorMessage(error) })
      }
    },
  }))
}

/** 칸 추가·수정 창의 상태와 동작. 창을 열 때마다 지표 목록을 새로 불러온다. */
export function useWidgetForm(
  initialTitle: string,
  initialMetricId: string | null,
  save: (title: string, metricId: string | null) => Promise<void>,
) {
  const [store] = useState(() => createWidgetFormStore(initialTitle, initialMetricId, save))
  const title = useStore(store, (s) => s.title)
  const metricId = useStore(store, (s) => s.metricId)
  const metrics = useStore(store, (s) => s.metrics)
  const metricsError = useStore(store, (s) => s.metricsError)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)

  useEffect(() => {
    void store.getState().loadMetrics()
  }, [store])

  return {
    title,
    metricId,
    metrics,
    metricsError,
    removedMetricId: findRemovedMetricId(metrics, initialMetricId),
    saving,
    error,
    canSave: canSave({ title, metrics, saving }),
    /** 화면이 다시 그려지기 전에도 저장 중인지 알 수 있게 store에서 바로 읽는다. */
    isSaving: () => store.getState().saving,
    change: (value: string) => store.getState().change(value),
    changeMetric: (value: string) => store.getState().changeMetric(value),
    retryMetrics: () => void store.getState().loadMetrics(),
    submit: (close: () => void) => void store.getState().submit(close),
  }
}

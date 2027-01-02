import { useEffect, useRef, type FormEvent } from 'react'
import type { Widget } from '../../../../model/dashboard/widgetApi.ts'
import { MAX_TITLE_LENGTH, useWidgetForm } from './hooks/useWidgetForm.ts'

interface Props {
  /** 수정할 칸. 추가면 null. */
  widget: Widget | null
  onSave: (title: string, metricId: string | null) => Promise<void>
  onClose: () => void
}

/** 칸 추가·수정 창. 그리면 바로 열린다. */
function WidgetFormDialog({ widget, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const {
    title,
    metricId,
    metrics,
    metricsError,
    removedMetricId,
    saving,
    error,
    canSave,
    isSaving,
    change,
    changeMetric,
    retryMetrics,
    submit,
  } = useWidgetForm(widget?.title ?? '', widget?.metric_id ?? null, onSave)
  const heading = widget ? '칸 수정' : '칸 추가'

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(() => ref.current?.close())
  }

  return (
    <dialog
      ref={ref}
      aria-label={heading}
      // 저장 중에는 Esc로 닫지 않는다. Esc를 거듭 누르면 브라우저가 막기를 무시하고 닫으므로 다시 연다
      onCancel={(event) => isSaving() && event.preventDefault()}
      onClose={() => (isSaving() ? ref.current?.showModal() : onClose())}
      className="w-full max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <h4>{heading}</h4>

        <label className="flex flex-col gap-1">
          제목
          <input
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            disabled={saving}
            onChange={(event) => change(event.target.value)}
          />
        </label>

        {metrics && (
          <label className="flex flex-col gap-1">
            지표
            <select value={metricId ?? ''} disabled={saving} onChange={(event) => changeMetric(event.target.value)}>
              <option value="">고르지 않음</option>
              {metrics.map((metric) => (
                <option key={metric.metric_id} value={metric.metric_id}>
                  {metric.name}
                </option>
              ))}
              {removedMetricId && <option value={removedMetricId}>더 이상 제공하지 않는 지표</option>}
            </select>
          </label>
        )}

        {!metrics && !metricsError && <p className="text-sm text-gray-500">지표를 불러오는 중</p>}

        {metricsError && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-sm text-red-700">
              {metricsError}
            </p>
            <button type="button" onClick={retryMetrics}>
              다시 시도
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => ref.current?.close()}
            className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            취소
          </button>
          <button type="submit" disabled={!canSave}>
            저장
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default WidgetFormDialog

import type { Widget } from '../../../../model/dashboard/widgetApi.ts'
import WidgetMetric from './components/WidgetMetric.tsx'

interface Props {
  widget: Widget
  /** 수정·삭제 버튼을 보여준다. */
  canManage: boolean
  /** 버튼을 막는다. */
  busy: boolean
  onEdit: (widget: Widget) => void
  onDelete: (widget: Widget) => void
}

/** 대시보드의 칸 하나. */
function WidgetCard({ widget, canManage, busy, onEdit, onDelete }: Props) {
  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-xs border border-gray-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 wrap-anywhere">{widget.title}</h4>
        {canManage && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => onEdit(widget)}
              disabled={busy}
              className="border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-50"
            >
              수정
            </button>
            <button
              type="button"
              onClick={() => onDelete(widget)}
              disabled={busy}
              className="border border-gray-300 bg-white px-3 py-1 text-red-700 hover:bg-red-50"
            >
              삭제
            </button>
          </div>
        )}
      </div>
      <WidgetMetric widget={widget} />
    </article>
  )
}

export default WidgetCard

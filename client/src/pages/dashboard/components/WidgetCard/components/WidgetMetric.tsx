import { formatBaseMonth, formatCount } from '../../../../../model/dashboard/metricFormat.ts'
import type { Widget } from '../../../../../model/dashboard/widgetApi.ts'

interface Props {
  widget: Widget
}

/** 칸의 숫자 부분. 숫자가 없으면 이유를 알려준다. */
function WidgetMetric({ widget: { metric_id, metric } }: Props) {
  if (!metric) {
    return (
      <p className="py-6 text-center text-sm text-gray-500">
        {metric_id === null ? '지표를 골라 주세요' : '더 이상 제공하지 않는 지표입니다. 다른 지표를 골라 주세요'}
      </p>
    )
  }

  const { name, unit, display, base_month, is_sample, total, rows } = metric
  const format = (value: number) => `${formatCount(value)}${unit}`

  return (
    <div className="flex flex-1 flex-col gap-3">
      <p className="text-sm text-gray-500 wrap-anywhere">{name}</p>

      {display === 'TOTAL' ? (
        <p className="py-4 text-center text-4xl font-bold text-gray-900 tabular-nums wrap-anywhere">{format(total)}</p>
      ) : (
        <table className="tabular-nums">
          <tbody>
            {rows.map(({ category, value }) => (
              <tr key={category}>
                <th scope="row" className="border-gray-200 px-0 font-normal text-gray-700 wrap-anywhere">
                  {category}
                </th>
                <td className="w-px px-0 pl-3 text-right align-top whitespace-nowrap">{format(value)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="border-b-0 px-0">
                합계
              </th>
              <td className="border-b-0 px-0 pl-3 text-right font-semibold whitespace-nowrap text-gray-900">
                {format(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      )}

      <p className="mt-auto text-xs text-gray-500">
        {formatBaseMonth(base_month)} 기준{is_sample && ' · 예시 데이터'}
      </p>
    </div>
  )
}

export default WidgetMetric

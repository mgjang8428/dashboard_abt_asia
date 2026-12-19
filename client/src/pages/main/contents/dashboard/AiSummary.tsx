import { useDashboardStore } from '../../../../stores/dashboardStore.ts'
import { createAiSummary } from '../../../../prototype/mockAiSummary.ts'
import Card from './components/Card.tsx'

/**
 * 경영 대시보드의 AI 요약 영역. 선택한 달의 지표를 영역별로 요약해 보여준다.
 * 인건비를 볼 수 없는 권한이면 인건비 줄을 뺀다.
 * 프로토타입이라 실제 AI가 아니라 시연용으로 만든 문장이다(prototype/mockAiSummary.ts).
 */
function AiSummary({ canViewLaborCost }: { canViewLaborCost: boolean }) {
  const monthIndex = useDashboardStore((state) => state.monthIndex)
  const summary = createAiSummary(monthIndex).filter((item) => canViewLaborCost || item.topic !== '인건비')

  return (
    <section id="dashboard-ai-summary" className="flex flex-col gap-2">
      <h4 className="flex items-center gap-2">
        <span className="rounded-xs bg-gray-900 px-1.5 py-0.5 text-xs font-semibold text-white">AI</span>
        AI 요약
      </h4>

      <Card>
        <dl className="flex flex-col gap-1.5">
          {summary.map((item) => (
            <div key={item.topic} className="grid grid-cols-[6rem_1fr] gap-3">
              <dt className="text-sm">{item.topic}</dt>
              <dd className="text-sm text-gray-700">{item.text}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </section>
  )
}

export default AiSummary

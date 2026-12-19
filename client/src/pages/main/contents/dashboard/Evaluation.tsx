import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import Card from './components/Card.tsx'
import ProgressBar from './components/ProgressBar.tsx'

/** 경영 대시보드의 평가 영역. 선택한 달의 시연용 임의 데이터를 보여준다. */
function Evaluation() {
  const { evaluation } = useMonthlyData()
  const rate = (evaluation.submitted / evaluation.target) * 100

  return (
    <section id="dashboard-evaluation" className="flex flex-col gap-2">
      <h4>평가</h4>

      {/* 넓은 화면에서 화면의 반만 차지한다. */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card id="dashboard-evaluation-self-rate">
          <p className="text-xs text-gray-500">셀프평가 제출률</p>
          <p className="mt-0.5 text-xl font-bold text-gray-900">
            {rate.toFixed(1)}
            <span className="ml-1 text-sm font-medium text-gray-500">%</span>
          </p>
          <div className="mt-2">
            <ProgressBar percent={rate} />
          </div>
          <small className="mt-2 block">
            대상 {evaluation.target.toLocaleString()}명 중 {evaluation.submitted.toLocaleString()}명 제출
          </small>
        </Card>
      </div>
    </section>
  )
}

export default Evaluation

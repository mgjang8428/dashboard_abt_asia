import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import StatCard from './components/StatCard.tsx'

/** 경영 대시보드의 법정업무 미이행 영역. 항목별 미이행 인원을 숫자로만 보여준다. 선택한 달의 시연용 임의 데이터. */
function Statutory() {
  const { statutory } = useMonthlyData()
  return (
    <section id="dashboard-statutory" className="flex flex-col gap-2">
      <h4>법정업무 미이행</h4>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard id="dashboard-statutory-training" label="법정교육" value={statutory.training.toLocaleString()} unit="명" />
        <StatCard id="dashboard-statutory-health-check" label="건강검진" value={statutory.healthCheck.toLocaleString()} unit="명" />
        <StatCard id="dashboard-statutory-year-end-tax" label="연말정산" value={statutory.yearEndTax.toLocaleString()} unit="명" />
      </div>
    </section>
  )
}

export default Statutory

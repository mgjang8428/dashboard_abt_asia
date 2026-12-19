import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import { getLaborCostTrend } from '../../../../prototype/mockDashboard.ts'
import Card from './components/Card.tsx'
import StatCard from './components/StatCard.tsx'
import BarList from './components/BarList.tsx'
import TrendChart from './components/TrendChart.tsx'

/** 경영 대시보드의 인건비 영역. 선택한 달의 시연용 임의 데이터를 보여준다. */
function LaborCost() {
  const { laborCost } = useMonthlyData()
  const total = laborCost.byDepartment.reduce((sum, item) => sum + item.value, 0)
  const diff = total - laborCost.prevMonthTotal
  const sign = diff > 0 ? '+' : diff < 0 ? '-' : ''

  const trend = getLaborCostTrend()
  const forecast = trend[trend.length - 1]
  const latest = trend[trend.length - 2]
  const forecastRate = ((forecast.value - latest.value) / latest.value) * 100

  return (
    <section id="dashboard-labor-cost" className="flex flex-col gap-2">
      <h4>인건비</h4>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard id="dashboard-labor-cost-total" label="인건비 합계" value={total.toLocaleString()} unit="원" />
        <StatCard
          id="dashboard-labor-cost-diff"
          label="전월 대비 인건비"
          value={`${sign}${Math.abs(diff).toLocaleString()}`}
          unit="원"
          description={`전월 ${laborCost.prevMonthTotal.toLocaleString()}원`}
        />
        <StatCard id="dashboard-labor-cost-overtime-discount" label="야근 대비 연봉 할인율" value={laborCost.overtimeDiscountRate.toFixed(1)} unit="%" />
      </div>

      {/* 차트 칸은 넓은 화면에서 반씩 나란히 놓는다. */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <Card id="dashboard-labor-cost-trend" title="인건비 추이 · 다음 달 예측">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs text-gray-700">
              {forecast.label} 예측 인건비{' '}
              <span className="font-semibold text-gray-900">{forecast.value.toLocaleString()}원</span>
              <span className="ml-1 text-gray-500">
                ({latest.label} 대비 {forecastRate >= 0 ? '+' : ''}
                {forecastRate.toFixed(1)}%)
              </span>
            </p>
            <small>단위: 백만 원 · 실선 실적, 점선 예측</small>
          </div>
          <TrendChart points={trend} />
          <small className="mt-2 block">예측은 최근 3개월 평균 증감을 반영한 단순 추정치입니다.</small>
        </Card>

        <Card id="dashboard-labor-cost-by-department" title="부서별 인건비">
          <BarList items={laborCost.byDepartment} unit="원" />
        </Card>
      </div>
    </section>
  )
}

export default LaborCost

import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import Card from './components/Card.tsx'
import StatCard from './components/StatCard.tsx'
import BarList from './components/BarList.tsx'

/** 경영 대시보드의 인건비 영역. 선택한 달의 시연용 임의 데이터를 보여준다. */
function LaborCost() {
  const { laborCost } = useMonthlyData()
  const total = laborCost.byDepartment.reduce((sum, item) => sum + item.value, 0)
  const diff = total - laborCost.prevMonthTotal
  const sign = diff > 0 ? '+' : diff < 0 ? '-' : ''

  return (
    <section className="flex flex-col gap-4">
      <h4>인건비</h4>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard label="인건비 합계" value={total.toLocaleString()} unit="원" />
        <StatCard
          label="전월 대비 인건비"
          value={`${sign}${Math.abs(diff).toLocaleString()}`}
          unit="원"
          description={`전월 ${laborCost.prevMonthTotal.toLocaleString()}원`}
        />
        <StatCard label="야근 대비 연봉 할인율" value={laborCost.overtimeDiscountRate.toFixed(1)} unit="%" />
      </div>

      <Card title="부서별 인건비">
        <BarList items={laborCost.byDepartment} unit="원" />
      </Card>
    </section>
  )
}

export default LaborCost

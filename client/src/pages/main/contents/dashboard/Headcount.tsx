import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import Card from './components/Card.tsx'
import StatCard from './components/StatCard.tsx'
import BarList from './components/BarList.tsx'

/** 경영 대시보드의 인원 현황 영역. 선택한 달의 시연용 임의 데이터를 보여준다. */
function Headcount() {
  const { headcount } = useMonthlyData()
  const total = headcount.byCorporation.reduce((sum, item) => sum + item.value, 0)
  const leaveRate = (headcount.leaves / total) * 100
  const earlyLeaveRate = (headcount.recentHiresLeft / headcount.recentHires) * 100

  return (
    <section id="dashboard-headcount" className="flex flex-col gap-2">
      <h4>인원 현황</h4>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard id="dashboard-headcount-total" label="전체 인원" value={total.toLocaleString()} unit="명" />
        <StatCard id="dashboard-headcount-hires" label="입사자 수" value={headcount.hires.toLocaleString()} unit="명" />
        <StatCard id="dashboard-headcount-leaves" label="퇴사자 수" value={headcount.leaves.toLocaleString()} unit="명" />
        <StatCard id="dashboard-headcount-leave-rate" label="퇴사율" value={leaveRate.toFixed(1)} unit="%" description="퇴사자 수 ÷ 전체 인원" />
        <StatCard
          id="dashboard-headcount-early-leave-rate"
          label="3개월 내 퇴사율"
          value={earlyLeaveRate.toFixed(1)}
          unit="%"
          description={`최근 3개월 입사자 ${headcount.recentHires}명 중 ${headcount.recentHiresLeft}명`}
        />
      </div>

      {/* 차트 칸은 넓은 화면에서 화면의 반만 차지한다. */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <Card id="dashboard-headcount-by-corporation" title="법인별 인원">
          <BarList items={headcount.byCorporation} unit="명" />
        </Card>
      </div>
    </section>
  )
}

export default Headcount

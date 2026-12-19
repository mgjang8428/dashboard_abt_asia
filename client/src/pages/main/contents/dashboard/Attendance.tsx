import { useMonthlyData } from '../../../../stores/dashboardStore.ts'
import StatCard from './components/StatCard.tsx'

/** 경영 대시보드의 근태 영역. 선택한 달의 시연용 임의 데이터를 보여준다. */
function Attendance() {
  const { attendance } = useMonthlyData()
  return (
    <section id="dashboard-attendance" className="flex flex-col gap-2">
      <h4>근태</h4>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <StatCard id="dashboard-attendance-overtime" label="연장근로 합계" value={attendance.overtimeHours.toLocaleString()} unit="h" />
        <StatCard id="dashboard-attendance-late" label="지각" value={attendance.lateCount.toLocaleString()} unit="회" />
      </div>
    </section>
  )
}

export default Attendance

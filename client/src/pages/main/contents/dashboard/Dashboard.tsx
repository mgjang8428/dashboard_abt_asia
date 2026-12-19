import { laborCostRoles, useUserStore } from '../../../../stores/userStore.ts'
import DashboardTitle from './components/DashboardTitle.tsx'
import AiSummary from './AiSummary.tsx'
import Headcount from './Headcount.tsx'
import LaborCost from './LaborCost.tsx'
import Attendance from './Attendance.tsx'
import Evaluation from './Evaluation.tsx'
import Statutory from './Statutory.tsx'

/**
 * 경영 대시보드. AI 요약, 인원 현황, 인건비, 근태, 평가, 법정업무 미이행을 한 화면에 차례로 보여준다.
 * 인건비는 laborCostRoles 권한만 본다.
 */
function Dashboard() {
  const canViewLaborCost = laborCostRoles.includes(useUserStore((state) => state.role))

  return (
    <div className="flex flex-col gap-6">
      <DashboardTitle title="경영 대시보드" />
      <AiSummary canViewLaborCost={canViewLaborCost} />
      <Headcount />
      {canViewLaborCost && <LaborCost />}
      <Attendance />
      <Evaluation />
      <Statutory />
    </div>
  )
}

export default Dashboard

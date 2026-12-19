import DashboardTitle from './components/DashboardTitle.tsx'
import AiSummary from './AiSummary.tsx'
import Headcount from './Headcount.tsx'
import LaborCost from './LaborCost.tsx'
import Attendance from './Attendance.tsx'
import Evaluation from './Evaluation.tsx'

/** 경영 대시보드. AI 요약, 인원 현황, 인건비, 근태, 평가를 한 화면에 차례로 보여준다. */
function Dashboard() {
  return (
    <div className="flex flex-col gap-10 pb-24">
      <DashboardTitle title="경영 대시보드" />
      <AiSummary />
      <Headcount />
      <LaborCost />
      <Attendance />
      <Evaluation />
    </div>
  )
}

export default Dashboard

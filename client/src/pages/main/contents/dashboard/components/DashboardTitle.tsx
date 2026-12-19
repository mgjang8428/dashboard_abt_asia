import { monthlyData } from '../../../../../prototype/mockDashboard.ts'
import { useDashboardStore } from '../../../../../stores/dashboardStore.ts'

/** 경영 대시보드 화면 제목. 오른쪽에서 볼 달을 고른다. 스크롤해도 화면 위쪽에 붙어 있다. */
function DashboardTitle({ title }: { title: string }) {
  const monthIndex = useDashboardStore((state) => state.monthIndex)
  const setMonthIndex = useDashboardStore((state) => state.setMonthIndex)

  return (
    /*
     * 스크롤해도 Header + Menu 바로 아래에 붙어 있는다(--top-bar-height는 Main에서 넘겨준다).
     * 배경을 칠해 아래로 지나가는 내용을 가리고, Content 좌우 여백(p-6)만큼 넓혀 화면 끝까지 덮는다.
     */
    <div id="dashboard-title" className="sticky top-(--top-bar-height) z-[5] -mx-6 -mt-6 flex items-end justify-between border-b border-gray-200 bg-gray-50 px-6 py-3">
      <h3>{title}</h3>
      <div className="flex items-center gap-2">
        <label htmlFor="dashboard-month">기준 월</label>
        <select id="dashboard-month" value={monthIndex} onChange={(e) => setMonthIndex(Number(e.target.value))}>
          {monthlyData.map((month, i) => (
            <option key={month.label} value={i}>
              {month.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

export default DashboardTitle

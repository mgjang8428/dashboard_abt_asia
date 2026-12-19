import { monthlyData, type MonthlyData } from './mockDashboard.ts'

/**
 * 시연용 AI 요약. 실제 AI를 호출하지 않고, 선택한 달의 임의 데이터로 정해진 문장 틀을 채워 만든다.
 * 앞 달 데이터가 있으면 전월과 비교하는 문장을 붙인다.
 */

/** 원 단위 금액을 '9억 80만 원'처럼 읽기 쉬운 형태로. */
function formatWon(value: number): string {
  const eok = Math.floor(value / 100_000_000)
  const man = Math.floor((value % 100_000_000) / 10_000)
  const parts = []
  if (eok > 0) parts.push(`${eok}억`)
  if (man > 0) parts.push(`${man.toLocaleString()}만`)
  return `${parts.join(' ') || '0'} 원`
}

/** 차이를 '4명 늘었습니다' / '변동이 없습니다' 같은 말로. */
function change(diff: number, unit: string, up = '늘었습니다', down = '줄었습니다'): string {
  if (diff === 0) return '변동이 없습니다'
  return `${Math.abs(diff).toLocaleString()}${unit} ${diff > 0 ? up : down}`
}

function sum(items: { value: number }[]): number {
  return items.reduce((total, item) => total + item.value, 0)
}

/** 영역별 요약 문장. */
export interface AiSummaryItem {
  topic: string
  text: string
}

/** monthlyData[monthIndex] 달의 AI 요약(시연용). */
export function createAiSummary(monthIndex: number): AiSummaryItem[] {
  const month: MonthlyData = monthlyData[monthIndex]
  const prev: MonthlyData | undefined = monthlyData[monthIndex - 1]

  // 인원 현황
  const { headcount } = month
  const total = sum(headcount.byCorporation)
  const leaveRate = ((headcount.leaves / total) * 100).toFixed(1)
  const headcountText = [
    `전체 인원은 ${total.toLocaleString()}명${prev ? `으로 전월 대비 ${change(total - sum(prev.headcount.byCorporation), '명')}` : '입니다'}.`,
    `입사 ${headcount.hires}명, 퇴사 ${headcount.leaves}명으로 퇴사율은 ${leaveRate}%입니다.`,
  ].join(' ')

  // 인건비
  const { laborCost } = month
  const costTotal = sum(laborCost.byDepartment)
  const costDiff = costTotal - laborCost.prevMonthTotal
  const costRate = ((Math.abs(costDiff) / laborCost.prevMonthTotal) * 100).toFixed(1)
  const topDept = [...laborCost.byDepartment].sort((a, b) => b.value - a.value)[0]
  const laborCostText = [
    `인건비 합계는 ${formatWon(costTotal)}으로 전월 대비 ${
      costDiff === 0 ? '변동이 없습니다' : `${formatWon(Math.abs(costDiff))}(${costRate}%) ${costDiff > 0 ? '증가했습니다' : '감소했습니다'}`
    }.`,
    `부서별로는 ${topDept.name}의 인건비가 가장 큽니다.`,
  ].join(' ')

  // 근태
  const { attendance } = month
  const attendanceText = [
    `연장근로는 총 ${attendance.overtimeHours.toLocaleString()}시간${
      prev ? `으로 전월보다 ${change(attendance.overtimeHours - prev.attendance.overtimeHours, '시간')}` : '입니다'
    }.`,
    `지각은 ${attendance.lateCount}회${prev ? `로 전월보다 ${change(attendance.lateCount - prev.attendance.lateCount, '회')}` : '입니다'}.`,
  ].join(' ')

  // 평가
  const { evaluation } = month
  const submitRate = ((evaluation.submitted / evaluation.target) * 100).toFixed(1)
  const notSubmitted = evaluation.target - evaluation.submitted
  const evaluationText = `셀프평가 제출률은 ${submitRate}%이며, 아직 ${notSubmitted.toLocaleString()}명이 제출하지 않았습니다.`

  return [
    { topic: '인원 현황', text: headcountText },
    { topic: '인건비', text: laborCostText },
    { topic: '근태', text: attendanceText },
    { topic: '평가', text: evaluationText },
  ]
}

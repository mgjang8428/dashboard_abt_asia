/** 경영 대시보드 시연용 임의 데이터. 실제 데이터가 붙기 전까지 쓴다. */

/** 법인 목록. */
export const corporations = [
  '㈜ 에이비티아시아',
  '㈜ 코스토리',
  '㈜ 에이비티제주',
  '㈜ 비무버',
  '㈜ 비커스랩',
  '㈜ 1440롱제비티',
  '㈜ 엔에스에스엔터테인먼트',
  '(미입력)',
] as const

/** 부서 목록. */
export const departments = [
  '대표이사실',
  '비서실',
  '경영지원팀',
  '국내사업팀',
  '글로벌사업팀',
  '상품기획팀',
  'SCM팀',
  '비무버',
  '비커스랩',
  '1440롱제비티',
  '에이비티제주',
  '(미지정)',
] as const

type NameValue = { name: string; value: number }

/** 법인 순서대로 인원을 받아 법인별 인원 목록을 만든다. */
function byCorporation(values: number[]): NameValue[] {
  return corporations.map((name, i) => ({ name, value: values[i] }))
}

/** 부서 순서대로 인건비(백만 원)를 받아 부서별 인건비(원) 목록을 만든다. */
function byDepartment(millions: number[]): NameValue[] {
  return departments.map((name, i) => ({ name, value: Math.round(millions[i] * 1_000_000) }))
}

/** 이번 달로부터 offset개월 전의 표시 이름. 예: 2026년 12월 */
function monthLabel(offset: number): string {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() - offset)
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월`
}

/** 한 달 치 경영 대시보드 데이터. */
export interface MonthlyData {
  /** 예: 2026년 12월 */
  label: string
  headcount: {
    /** 법인별 인원(명) */
    byCorporation: NameValue[]
    /** 입사자 수(명) */
    hires: number
    /** 퇴사자 수(명) */
    leaves: number
    /** 최근 3개월 입사자 수(명). 3개월 내 퇴사율 계산에 쓴다. */
    recentHires: number
    /** 최근 3개월 입사자 중 3개월 안에 퇴사한 인원(명) */
    recentHiresLeft: number
  }
  laborCost: {
    /** 부서별 인건비(원). 합계는 이 값들을 더해 구한다. */
    byDepartment: NameValue[]
    /** 전월 인건비 합계(원). 전월 대비 증감액 계산에 쓴다. */
    prevMonthTotal: number
    /** 야근 대비 연봉 할인율(%) */
    overtimeDiscountRate: number
  }
  attendance: {
    /** 연장근로 합계(h) */
    overtimeHours: number
    /** 지각(회) */
    lateCount: number
  }
  evaluation: {
    /** 셀프평가 대상 인원(명) */
    target: number
    /** 셀프평가 제출 인원(명) */
    submitted: number
  }
  /** 법정업무 미이행 인원(명) */
  statutory: {
    /** 법정교육 미이수 */
    training: number
    /** 건강검진 미실시 */
    healthCheck: number
    /** 연말정산 미제출 */
    yearEndTax: number
  }
}

/**
 * 최근 3개월 데이터. 오래된 달부터 이번 달 순서.
 * 각 달의 전월 인건비 합계는 바로 앞 달의 부서별 인건비 합계와 같다.
 */
export const monthlyData: MonthlyData[] = [
  {
    label: monthLabel(2),
    headcount: {
      byCorporation: byCorporation([138, 56, 22, 16, 13, 10, 9, 4]),
      hires: 11,
      leaves: 5,
      recentHires: 22,
      recentHiresLeft: 2,
    },
    laborCost: {
      byDepartment: byDepartment([46.2, 11.7, 92.3, 174.0, 147.5, 84.1, 68.3, 60.9, 49.7, 42.7, 75.6, 5.9]),
      prevMonthTotal: 851_300_000,
      overtimeDiscountRate: 7.2,
    },
    attendance: { overtimeHours: 1_102, lateCount: 41 },
    evaluation: { target: 268, submitted: 251 },
    statutory: { training: 18, healthCheck: 9, yearEndTax: 0 },
  },
  {
    label: monthLabel(1),
    headcount: {
      byCorporation: byCorporation([140, 57, 23, 16, 14, 11, 9, 3]),
      hires: 10,
      leaves: 5,
      recentHires: 23,
      recentHiresLeft: 3,
    },
    laborCost: {
      byDepartment: byDepartment([47.2, 12.0, 94.2, 177.3, 150.5, 85.8, 69.7, 62.2, 50.7, 43.6, 77.2, 6.0]),
      prevMonthTotal: 858_900_000,
      overtimeDiscountRate: 7.5,
    },
    attendance: { overtimeHours: 1_190, lateCount: 33 },
    evaluation: { target: 273, submitted: 239 },
    statutory: { training: 12, healthCheck: 6, yearEndTax: 0 },
  },
  {
    label: monthLabel(0),
    headcount: {
      byCorporation: byCorporation([142, 58, 23, 17, 14, 11, 9, 3]),
      hires: 9,
      leaves: 6,
      recentHires: 24,
      recentHiresLeft: 3,
    },
    laborCost: {
      byDepartment: byDepartment([48.5, 12.3, 96.8, 182.4, 154.7, 88.2, 71.6, 63.9, 52.1, 44.8, 79.3, 6.2]),
      prevMonthTotal: 876_400_000,
      overtimeDiscountRate: 7.8,
    },
    attendance: { overtimeHours: 1_284, lateCount: 37 },
    evaluation: { target: 277, submitted: 214 },
    statutory: { training: 7, healthCheck: 4, yearEndTax: 23 },
  },
]

/** 인건비 추이의 한 점. forecast가 true면 예측값. */
export interface LaborCostPoint {
  label: string
  /** 인건비 합계(원) */
  value: number
  forecast: boolean
}

/**
 * 인건비 추이(최근 3개월 실적)와 다음 달 예측(시연용).
 * 예측은 실제 모델이 아니라 최근 3개월의 월평균 증감액을 이번 달 합계에 더한 단순 추정이다.
 */
export function getLaborCostTrend(): LaborCostPoint[] {
  const actual: LaborCostPoint[] = monthlyData.map((month) => ({
    label: month.label,
    value: month.laborCost.byDepartment.reduce((sum, item) => sum + item.value, 0),
    forecast: false,
  }))
  const first = monthlyData[0].laborCost.prevMonthTotal
  const last = actual[actual.length - 1].value
  const avgChange = (last - first) / actual.length
  // 10만 원 단위로 반올림
  const forecastValue = Math.round((last + avgChange) / 100_000) * 100_000

  return [...actual, { label: monthLabel(-1), value: forecastValue, forecast: true }]
}

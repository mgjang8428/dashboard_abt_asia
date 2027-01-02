/** 세 자리마다 쉼표를 넣는다. 예: 1234 → '1,234' */
export function formatCount(value: number): string {
  return value.toLocaleString('ko-KR')
}

/** 기준월을 화면에 보여줄 모양으로 바꾼다. 예: '2026-11' → '2026년 11월' */
export function formatBaseMonth(baseMonth: string): string {
  const [year, month] = baseMonth.split('-')
  return `${year}년 ${Number(month)}월`
}

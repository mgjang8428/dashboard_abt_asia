import ProgressBar from './ProgressBar.tsx'

interface BarListProps {
  items: { name: string; value: number }[]
  unit: string
}

/**
 * 항목별 값을 가로 막대로 보여준다. 막대 길이는 가장 큰 값을 기준으로 한다. 라이브러리 없이 Tailwind로 그린다.
 * 값 칸 너비는 가장 긴 값에 맞춰져 모든 줄의 막대가 같은 위치에서 시작하고 끝난다.
 */
function BarList({ items, unit }: BarListProps) {
  const max = Math.max(...items.map((item) => item.value), 1)

  return (
    <ul className="grid grid-cols-[10rem_1fr_auto] items-center gap-x-3 gap-y-1 text-xs">
      {items.map((item) => (
        <li key={item.name} className="contents">
          <span className="truncate text-gray-700" title={item.name}>
            {item.name}
          </span>
          <ProgressBar percent={(item.value / max) * 100} />
          <span className="text-right font-medium text-gray-900">
            {item.value.toLocaleString()}
            {unit}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default BarList

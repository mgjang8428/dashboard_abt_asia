import type { LaborCostPoint } from '../../../../../prototype/mockDashboard.ts'

/** 차트 크기(viewBox 기준). 실제 너비는 칸에 맞춰 늘어난다. */
const WIDTH = 600
const HEIGHT = 200
const PAD = { top: 30, right: 50, bottom: 32, left: 50 }

/**
 * 인건비 추이 꺾은선 차트. 라이브러리 없이 SVG로 그린다.
 * 실적은 실선과 채운 점, 예측은 점선과 빈 점으로 그린다. 값은 백만 원 단위로 표시한다.
 */
function TrendChart({ points }: { points: LaborCostPoint[] }) {
  const values = points.map((p) => p.value)
  // 변화가 잘 보이도록 세로축은 0이 아니라 최소/최대값 주변으로 잡는다.
  const min = Math.min(...values) * 0.98
  const max = Math.max(...values) * 1.02

  const x = (i: number) => PAD.left + (i * (WIDTH - PAD.left - PAD.right)) / (points.length - 1)
  const y = (v: number) => PAD.top + ((max - v) * (HEIGHT - PAD.top - PAD.bottom)) / (max - min)
  const toMillion = (v: number) => Math.round(v / 1_000_000).toLocaleString()

  const actualPoints = points.filter((p) => !p.forecast)
  const lastActual = actualPoints.length - 1
  const actualPath = actualPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ')
  const forecastPath = points
    .slice(lastActual)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(lastActual + i)},${y(p.value)}`)
    .join(' ')

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="인건비 추이 차트">
      {/* 가로 보조선 */}
      {[0, 0.5, 1].map((r) => {
        const gy = PAD.top + r * (HEIGHT - PAD.top - PAD.bottom)
        return <line key={r} x1={PAD.left} x2={WIDTH - PAD.right} y1={gy} y2={gy} stroke="#e5e7eb" />
      })}

      <path d={actualPath} fill="none" stroke="#9E1F24" strokeWidth="2.5" />
      <path d={forecastPath} fill="none" stroke="#9E1F24" strokeWidth="2.5" strokeDasharray="6 6" />

      {points.map((p, i) => (
        <g key={p.label}>
          <circle
            cx={x(i)}
            cy={y(p.value)}
            r="4"
            fill={p.forecast ? '#ffffff' : '#9E1F24'}
            stroke="#9E1F24"
            strokeWidth="2"
          />
          <text x={x(i)} y={y(p.value) - 12} textAnchor="middle" fontSize="13" fontWeight="600" fill="#111827">
            {toMillion(p.value)}
          </text>
          <text x={x(i)} y={HEIGHT - 8} textAnchor="middle" fontSize="12" fill={p.forecast ? '#9E1F24' : '#6b7280'}>
            {p.forecast ? `${p.label} (예측)` : p.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

export default TrendChart

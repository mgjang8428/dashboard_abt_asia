import Card from './Card.tsx'

interface StatCardProps {
  label: string
  value: string
  unit: string
  /** 값 아래에 보이는 보조 설명. */
  description?: string
}

/** 지표 하나를 숫자로 크게 보여주는 카드. */
function StatCard({ label, value, unit, description }: StatCardProps) {
  return (
    <Card>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">
        {value}
        <span className="ml-1 text-base font-medium text-gray-500">{unit}</span>
      </p>
      {description && <small className="mt-1 block">{description}</small>}
    </Card>
  )
}

export default StatCard

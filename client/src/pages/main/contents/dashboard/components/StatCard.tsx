import Card from './Card.tsx'

interface StatCardProps {
  /** 피드백 대상 구분용 HTML id. */
  id?: string
  label: string
  value: string
  unit: string
  /** 값 아래에 보이는 보조 설명. */
  description?: string
}

/** 지표 하나를 숫자로 크게 보여주는 카드. */
function StatCard({ id, label, value, unit, description }: StatCardProps) {
  return (
    <Card id={id}>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-gray-900">
        {value}
        <span className="ml-1 text-sm font-medium text-gray-500">{unit}</span>
      </p>
      {description && <small className="mt-0.5 block">{description}</small>}
    </Card>
  )
}

export default StatCard

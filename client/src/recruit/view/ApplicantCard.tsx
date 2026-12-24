import type { Card } from '../viewmodel/boardDisplay.ts'

interface Props {
  card: Card
  selected: boolean
  onToggle: (applicantId: number) => void
}

function ApplicantCard({ card, selected, onToggle }: Props) {
  const { applicant_id, name, round, stageLabel, daysText, waiting, overdue } = card
  const tone = overdue
    ? 'bg-orange-100 text-amber-900 hover:bg-orange-200'
    : 'bg-white text-gray-700 hover:bg-gray-50'
  const border = selected ? 'border-[#9E1F24] ring-1 ring-[#9E1F24]' : 'border-gray-200'

  return (
    <button
      type="button"
      onClick={() => onToggle(applicant_id)}
      aria-pressed={selected}
      className={`flex w-full flex-col items-start gap-0.5 border px-3 py-2 text-left font-normal wrap-anywhere ${tone} ${border}`}
    >
      <span>
        <span className="font-bold">{name}</span>
        {round && <span className="ml-1.5 text-xs font-semibold">{round}</span>}
      </span>
      {stageLabel && <span className="text-xs font-semibold">{stageLabel}</span>}
      <span className="text-xs">{daysText}</span>
      {waiting && <span className="text-xs">대기: {waiting}</span>}
    </button>
  )
}

export default ApplicantCard

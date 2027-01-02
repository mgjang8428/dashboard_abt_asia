import type { Card } from '../../../../hooks/boardDisplay.ts'
import type { CardDrag } from '../hooks/useCardDrag.ts'

interface Props {
  card: Card
  selected: boolean
  /** 끌어서 옮길 수 있을 때만 있다. */
  drag?: CardDrag
  onToggle: (applicantId: number) => void
}

function ApplicantCard({ card, selected, drag, onToggle }: Props) {
  const { applicant_id, stage, name, round, daysText, overdue, saving, recommended } = card
  const tone = overdue
    ? 'bg-orange-100 text-amber-900 hover:bg-orange-200'
    : `bg-white hover:bg-gray-50 ${stage === 'REJECTED' ? 'text-gray-500' : 'text-gray-700'}`
  const border = selected ? 'border-[#9E1F24] ring-1 ring-[#9E1F24]' : 'border-gray-200'

  return (
    <button
      type="button"
      onClick={() => onToggle(applicant_id)}
      aria-pressed={selected}
      aria-busy={saving || undefined}
      {...drag?.source(card)}
      className={`flex w-full flex-col items-start gap-0.5 border px-3 py-2 text-left font-normal wrap-anywhere ${tone} ${border} ${saving ? 'opacity-60' : ''}`}
    >
      <span>
        <span className="font-bold">{name}</span>
        {round && <span className="ml-1.5 text-xs font-semibold">{round}</span>}
        {recommended && (
          <span className="ml-1.5 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-blue-800">
            재추천
          </span>
        )}
      </span>
      <span className="text-xs">{daysText}</span>
      {saving && <span className="text-xs text-gray-500">저장 중...</span>}
    </button>
  )
}

export default ApplicantCard

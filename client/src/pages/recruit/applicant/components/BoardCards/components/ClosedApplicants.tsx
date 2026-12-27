import type { Card } from '../../../../hooks/boardDisplay.ts'
import type { CardDrag } from '../hooks/useCardDrag.ts'
import { useDisclosure } from '../../../../hooks/useDisclosure.ts'
import ApplicantCard from './ApplicantCard.tsx'

interface Props {
  cards: Card[]
  selectedId: number | null
  drag?: CardDrag
  onToggle: (applicantId: number) => void
}

/** 보류와 불합격을 묶은 칸. 처음에는 접혀 있다. */
function ClosedApplicants({ cards, selectedId, drag, onToggle }: Props) {
  const { isOpen: expanded, toggle } = useDisclosure()

  return (
    <div className="rounded-md border border-dashed border-gray-300 p-2">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={expanded}
        className="w-full bg-transparent px-2 py-1 text-left text-gray-700 hover:bg-gray-100"
      >
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span> 보류·불합격 {cards.length}
      </button>
      {expanded && cards.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {cards.map((card) => (
            <ApplicantCard
              key={card.applicant_id}
              card={card}
              selected={card.applicant_id === selectedId}
              drag={drag}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ClosedApplicants

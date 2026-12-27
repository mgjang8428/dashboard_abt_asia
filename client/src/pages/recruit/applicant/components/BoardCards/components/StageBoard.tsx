import type { Column } from '../../../../hooks/boardDisplay.ts'
import type { CardDrag } from '../hooks/useCardDrag.ts'
import { dropStyle } from './dropStyle.ts'
import ApplicantCard from './ApplicantCard.tsx'

interface Props {
  columns: Column[]
  selectedId: number | null
  drag?: CardDrag
  onToggle: (applicantId: number) => void
}

/** 6칸 보드. 좁은 화면에서는 가로로 스크롤한다. */
function StageBoard({ columns, selectedId, drag, onToggle }: Props) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[60rem] grid-cols-6 gap-3">
        {columns.map((column) => (
          <section
            key={column.stage}
            aria-label={column.label}
            {...drag?.target(column.stage)}
            className={`flex flex-col gap-2 rounded-md p-2 ${dropStyle(drag, column.stage, 'bg-gray-100')}`}
          >
            <div className="px-1">
              <h5 className="font-bold">{column.label}</h5>
              <p className="text-3xl font-bold text-gray-900 tabular-nums">{column.cards.length}</p>
              <p className="text-xs text-gray-500">{column.description}</p>
            </div>
            {column.cards.map((card) => (
              <ApplicantCard
                key={card.applicant_id}
                card={card}
                selected={card.applicant_id === selectedId}
                drag={drag}
                onToggle={onToggle}
              />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

export default StageBoard

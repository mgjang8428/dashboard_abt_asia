import type { ApplicantStage } from '../../../../../model/recruit/postingApi.ts'
import type { Card, Column } from '../../../hooks/boardDisplay.ts'
import { useCardDrag } from './hooks/useCardDrag.ts'
import ClosedApplicants from './components/ClosedApplicants.tsx'
import { dropStyle } from './components/dropStyle.ts'
import StageBoard from './components/StageBoard.tsx'

interface Props {
  columns: Column[]
  closed: Card[]
  selectedId: number | null
  canMove: boolean
  onMove: (applicantId: number, stage: ApplicantStage) => void
  onToggle: (applicantId: number) => void
}

const closedZones: { stage: ApplicantStage; label: string }[] = [
  { stage: 'ON_HOLD', label: '보류' },
  { stage: 'REJECTED', label: '불합격' },
]

/** 6칸 보드와 보류·불합격 칸. 카드를 끌어서 옮긴다. */
function BoardCards({ columns, closed, selectedId, canMove, onMove, onToggle }: Props) {
  const cardDrag = useCardDrag(onMove)
  const drag = canMove ? cardDrag : undefined

  return (
    <>
      <StageBoard columns={columns} selectedId={selectedId} drag={drag} onToggle={onToggle} />
      <ClosedApplicants cards={closed} selectedId={selectedId} drag={drag} onToggle={onToggle} />
      {/* 끄는 카드가 밀리면 끌기가 끝나므로 카드들보다 아래에 둔다. 화면 아래에 붙여 스크롤하지 않고 놓게 한다 */}
      {drag?.from && (
        <div className="sticky bottom-2 grid grid-cols-2 gap-3 rounded-md bg-white p-2 shadow-lg">
          {closedZones.map(({ stage, label }) => (
            <div
              key={stage}
              {...drag.target(stage)}
              className={`rounded-md py-5 text-center font-semibold ${dropStyle(drag, stage, 'bg-gray-100')}`}
            >
              {label}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

export default BoardCards

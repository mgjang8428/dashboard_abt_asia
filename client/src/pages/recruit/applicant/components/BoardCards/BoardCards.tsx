import { useBoardCards } from './hooks/useBoardCards.ts'
import { useCardDrag } from './hooks/useCardDrag.ts'
import StageBoard from './components/StageBoard.tsx'

/** 5칸 보드. 카드를 끌어서 옮긴다. */
function BoardCards() {
  const { columns, selectedId, canMove, move, toggle } = useBoardCards()
  const cardDrag = useCardDrag(move)
  const drag = canMove ? cardDrag : undefined

  return <StageBoard columns={columns} selectedId={selectedId} drag={drag} onToggle={toggle} />
}

export default BoardCards

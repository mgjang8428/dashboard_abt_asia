import { useEffect, useRef } from 'react'
import type { ApplicantStage } from '../../../../../../model/recruit/postingApi.ts'
import { useDisclosure } from '../../../../hooks/useDisclosure.ts'
import { useDismiss } from '../../../../hooks/useDismiss.ts'
import StagePopup from './StagePopup.tsx'

interface Props {
  stage: ApplicantStage
  /** 칩에 보여줄 단계와 차수. */
  stageText: string
  saving: boolean
  onMove: (stage: ApplicantStage) => void
}

/** 누르면 옮기는 창이 열리는 단계 칩. 끌기를 할 수 없는 키보드와 터치에서도 옮길 수 있다. */
function MoveStage({ stage, stageText, saving, onMove }: Props) {
  const { isOpen, close, toggle } = useDisclosure()
  const areaRef = useRef<HTMLDivElement>(null)
  const chipRef = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)

  useDismiss(isOpen, close, areaRef, chipRef)

  // 저장하는 동안 칩이 막히면 초점을 잃으므로, 끝난 뒤 다른 곳에 가지 않았으면 되돌린다
  useEffect(() => {
    if (saving || !refocus.current) return
    refocus.current = false
    if (document.activeElement === document.body) chipRef.current?.focus()
  }, [saving])

  function closeToChip() {
    close()
    chipRef.current?.focus()
  }

  return (
    <div
      ref={areaRef}
      // Tab으로 창 밖으로 나가면 닫는다. 다른 창이나 탭으로 갈 때는 relatedTarget이 없어 그대로 둔다
      onBlur={({ relatedTarget }) => {
        if (relatedTarget && !areaRef.current?.contains(relatedTarget)) close()
      }}
      className="relative"
    >
      <button
        ref={chipRef}
        type="button"
        onClick={toggle}
        disabled={saving}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-200"
      >
        {stageText} <span aria-hidden="true">▾</span>
      </button>
      {isOpen && !saving && (
        <StagePopup
          stage={stage}
          onCancel={closeToChip}
          onMove={(next) => {
            closeToChip()
            refocus.current = true
            onMove(next)
          }}
        />
      )}
    </div>
  )
}

export default MoveStage

import { useRef } from 'react'
import { useDisclosure } from '../../../hooks/useDisclosure.ts'
import { useDismiss } from '../../../hooks/useDismiss.ts'
import InvitePopup from './components/InvitePopup.tsx'

/** 면접관 초대 버튼과 그 아래의 작은 창. 보드를 다시 불러오면 함께 사라진다. */
function InviteInterviewer({ postingId }: { postingId: string }) {
  const { isOpen, close, toggle } = useDisclosure()
  const areaRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useDismiss(isOpen, close, areaRef, buttonRef)

  return (
    // 좁은 화면에서는 창이 화면을 벗어나지 않게 버튼 대신 윗줄 전체를 기준으로 둔다
    <div ref={areaRef} className="sm:relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
      >
        + 면접관 초대
      </button>
      {isOpen && <InvitePopup postingId={postingId} />}
    </div>
  )
}

export default InviteInterviewer

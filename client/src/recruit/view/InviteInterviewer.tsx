import { useEffect, useRef } from 'react'
import { useDisclosure } from '../viewmodel/useDisclosure.ts'
import InvitePopup from './InvitePopup.tsx'

/** 면접관 초대 버튼과 그 아래의 작은 창. 보드를 다시 불러오면 함께 사라진다. */
function InviteInterviewer({ postingId }: { postingId: string }) {
  const { isOpen, close, toggle } = useDisclosure()
  const areaRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Esc와 바깥 누르기로 닫는다. 창 안에서 초점을 잃어도 되게 문서에서 듣는다
  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return
      close()
      buttonRef.current?.focus()
    }
    function handlePointerDown(event: PointerEvent) {
      if (!areaRef.current?.contains(event.target as Node)) close()
    }
    // 공고 내용의 iframe 안을 누르면 pointerdown이 오지 않고 창(window)의 초점만 옮겨 간다.
    // 다른 창이나 탭으로 갈 때도 blur가 오지만 그때는 초점을 가진 요소가 iframe이 아니다
    let blurTimer: number | undefined
    function handleBlur() {
      // blur 시점에는 activeElement가 아직 바뀌지 않은 브라우저가 있다
      blurTimer = window.setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) close()
      })
    }
    window.addEventListener('blur', handleBlur)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.clearTimeout(blurTimer)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isOpen, close])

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

import { useEffect, type RefObject } from 'react'

/** 버튼 아래의 작은 창을 Esc와 바깥 누르기로 닫는다. Esc로 닫으면 초점이 버튼으로 돌아간다. */
export function useDismiss(
  isOpen: boolean,
  close: () => void,
  areaRef: RefObject<HTMLElement | null>,
  buttonRef: RefObject<HTMLButtonElement | null>,
) {
  // 창 안에서 초점을 잃어도 되게 문서에서 듣는다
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
  }, [isOpen, close, areaRef, buttonRef])
}

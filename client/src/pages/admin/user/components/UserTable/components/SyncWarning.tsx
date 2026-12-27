import { useLayoutEffect, useRef, useState } from 'react'
import { placeTooltip } from './tooltipPosition.ts'

/**
 * 동기화 경고 아이콘. 마우스를 올리거나 초점을 옮기면 사유를 보여준다.
 * 표의 스크롤 상자에 잘리지 않도록 사유는 화면 기준(fixed)으로 놓는다.
 */
function SyncWarning({ reason }: { reason: string }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const iconRef = useRef<HTMLSpanElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const open = hovered || focused

  useLayoutEffect(() => {
    if (!open) return

    function place() {
      const icon = iconRef.current
      const tooltip = tooltipRef.current
      if (!icon || !tooltip) return

      const anchor = icon.getBoundingClientRect()
      const { clientWidth: width, clientHeight: height } = document.documentElement
      const box = icon.closest('[data-scroll-box]')?.getBoundingClientRect()
      // 스크롤해 아이콘이 화면이나 표 밖으로 나가면 사유도 감춘다
      const outside =
        anchor.bottom < 0 ||
        anchor.top > height ||
        anchor.right < Math.max(0, box?.left ?? 0) ||
        anchor.left > Math.min(width, box?.right ?? width)
      const { left, top } = placeTooltip(anchor, tooltip.getBoundingClientRect(), { width, height })
      tooltip.style.left = `${left}px`
      tooltip.style.top = `${top}px`
      tooltip.style.visibility = outside ? 'hidden' : 'visible'
    }

    place()
    // 표 안의 스크롤은 window까지 올라오지 않으므로 capture 단계에서 받는다
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, reason])

  return (
    <>
      <span
        ref={iconRef}
        role="img"
        tabIndex={0}
        aria-label={`동기화 경고: ${reason}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="ml-1.5 inline-block cursor-help rounded-xs px-0.5 text-yellow-700 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        ⚠
      </span>
      {open && (
        // 사유는 아이콘의 이름으로 읽으므로 두 번 읽지 않게 숨긴다
        <span
          ref={tooltipRef}
          aria-hidden="true"
          className="fixed top-0 left-0 z-10 w-max max-w-[min(18rem,calc(100vw-1rem))] rounded-md bg-gray-900 px-3 py-2 text-xs font-normal break-words whitespace-normal text-white shadow-lg"
        >
          {reason}
        </span>
      )}
    </>
  )
}

export default SyncWarning

import { useEffect, useState } from 'react'

/**
 * 요소 위에 테두리를 덧그린다. 요소 자체의 스타일은 건드리지 않고 화면 위에 따로 그린다.
 * 스크롤하거나 창 크기가 바뀌면 위치를 다시 잡는다.
 */
function ElementHighlight({ element, color, label }: { element: Element; color: string; label?: string }) {
  const [rect, setRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setRect(element.getBoundingClientRect()))
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [element])

  if (!rect) return null
  return (
    <div
      className="pointer-events-none fixed z-[55] rounded-xs border-2"
      style={{ top: rect.top - 2, left: rect.left - 2, width: rect.width + 4, height: rect.height + 4, borderColor: color, backgroundColor: `${color}14` }}
    >
      {label && (
        <span
          className="absolute -top-6 left-0 max-w-80 truncate rounded-xs px-1.5 py-0.5 text-xs font-medium text-white"
          style={{ backgroundColor: color }}
        >
          {label}
        </span>
      )}
    </div>
  )
}

export default ElementHighlight

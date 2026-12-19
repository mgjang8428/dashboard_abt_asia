import { useEffect, useState, type RefObject } from 'react'
import ElementHighlight from './ElementHighlight.tsx'
import { findElement, getElementLabel, getFeedbackTarget, getSelector } from './elementInfo.ts'

const BRAND = '#9E1F24'
const PICK_COLOR = '#2563eb'

/**
 * 화면에서 요소를 골라 대상으로 정하는 기능. 피드백, 설계 패널이 같이 쓴다.
 * - picking 중에는 마우스를 올린 요소(가장 가까운, id가 붙은 요소)를 표시하고, 누르면 target이 된다. 패널 안은 제외. ESC로 취소.
 * - flash(selector)는 그 요소로 스크롤해 2초 동안 강조한다.
 * - highlights는 위 표시들을 그린 것으로, 패널이 화면에 그려 주면 된다.
 */
export function useElementPicker(panelRef: RefObject<HTMLElement | null>, targetLabel: string) {
  const [picking, setPicking] = useState(false)
  const [hovered, setHovered] = useState<Element | null>(null)
  const [target, setTarget] = useState<Element | null>(null)
  const [flashed, setFlashed] = useState<Element | null>(null)

  useEffect(() => {
    if (!picking) return
    const isOutsidePanel = (el: EventTarget | null): el is Element =>
      el instanceof Element && !panelRef.current?.contains(el) && !el.closest('[data-review-handle]')

    const onMove = (e: MouseEvent) => setHovered(isOutsidePanel(e.target) ? getFeedbackTarget(e.target) : null)
    const onClick = (e: MouseEvent) => {
      if (!isOutsidePanel(e.target)) return
      // 선택하는 동안에는 화면의 버튼이 실제로 동작하지 않게 막는다.
      e.preventDefault()
      e.stopPropagation()
      setTarget(getFeedbackTarget(e.target))
      setPicking(false)
      setHovered(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPicking(false)
      setHovered(null)
    }
    document.addEventListener('mousemove', onMove, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [picking, panelRef])

  // 목록에서 누른 요소는 2초 동안만 강조한다.
  useEffect(() => {
    if (!flashed) return
    const timer = setTimeout(() => setFlashed(null), 2000)
    return () => clearTimeout(timer)
  }, [flashed])

  /** 요소 위치 값으로 요소를 찾아 화면에 보이게 하고 강조한다. 못 찾으면 false. */
  const flash = (selector: string): boolean => {
    const element = findElement(selector)
    if (!element || panelRef.current?.contains(element)) return false
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashed(element)
    return true
  }

  const highlights = (
    <>
      {picking && hovered && (
        <ElementHighlight element={hovered} color={PICK_COLOR} label={`${getElementLabel(hovered)} ${getSelector(hovered)}`} />
      )}
      {target && <ElementHighlight element={target} color={BRAND} label={targetLabel} />}
      {flashed && <ElementHighlight element={flashed} color={BRAND} />}
    </>
  )

  return { picking, setPicking, target, setTarget, flash, highlights }
}

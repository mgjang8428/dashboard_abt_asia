import { useCallback } from 'react'

/**
 * 위에 고정한 영역의 높이를 재서 CSS 변수 --top-height에 둔다. 돌려준 ref를 그 영역에 붙인다.
 * 탭이 없거나 두 줄이 되면 높이가 달라지므로 바뀔 때마다 다시 잰다.
 */
export function useTopHeight() {
  return useCallback((top: HTMLElement | null) => {
    if (!top) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty('--top-height', `${top.offsetHeight}px`))
    observer.observe(top)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--top-height')
    }
  }, [])
}

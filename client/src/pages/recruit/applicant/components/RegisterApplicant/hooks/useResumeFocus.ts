import { useEffect, useRef } from 'react'

/**
 * 창이 넓어지면 키보드 위치를 파일 바꾸기로, 파일을 빼면 파일 선택으로 옮긴다.
 * 화면 너비만 바뀐 때에는 옮기지 않는다.
 */
export function useResumeFocus(hasFile: boolean, preview: File | null, wide: boolean) {
  const ref = useRef<HTMLFormElement>(null)
  const before = useRef({ hasFile, preview })

  useEffect(() => {
    const previous = before.current
    before.current = { hasFile, preview }
    const widened = wide && preview !== null && previous.preview === null
    const removed = (previous.hasFile && !hasFile) || (previous.preview !== null && preview === null)
    if (!widened && !removed) return
    const label = widened ? '이력서 파일 바꾸기' : '이력서 파일 선택'
    ref.current?.querySelector<HTMLElement>(`[aria-label="${label}"]`)?.focus()
  }, [hasFile, preview, wide])

  return ref
}

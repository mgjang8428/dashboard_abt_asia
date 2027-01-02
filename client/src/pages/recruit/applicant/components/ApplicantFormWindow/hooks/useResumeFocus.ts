import { useEffect, useRef } from 'react'

/**
 * 파일을 고르면 키보드 위치를 파일 바꾸기로, 파일을 빼면 파일 선택으로 옮긴다.
 * 화면 너비만 바뀐 때에는 옮기지 않는다.
 */
export function useResumeFocus(hasFile: boolean, preview: File | null) {
  const ref = useRef<HTMLFormElement>(null)
  const before = useRef({ hasFile, preview })

  useEffect(() => {
    const previous = before.current
    before.current = { hasFile, preview }
    const picked = preview !== null && previous.preview === null
    const removed = (previous.hasFile && !hasFile) || (previous.preview !== null && preview === null)
    if (!picked && !removed) return
    const label = picked ? '이력서 파일 바꾸기' : '이력서 파일 선택'
    ref.current?.querySelector<HTMLElement>(`[aria-label="${label}"]`)?.focus()
  }, [hasFile, preview])

  return ref
}

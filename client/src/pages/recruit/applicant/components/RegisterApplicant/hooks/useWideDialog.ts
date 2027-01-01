import { useSyncExternalStore } from 'react'

/** Tailwind의 lg와 같다. */
const WIDE = '(min-width: 1024px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** 등록 창을 넓혀 이력서를 옆에 둘 수 있는 화면인지. */
export function useWideDialog(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

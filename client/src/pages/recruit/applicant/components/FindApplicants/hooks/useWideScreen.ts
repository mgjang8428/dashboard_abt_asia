import { useSyncExternalStore } from 'react'

/** Tailwind의 xl과 같다. */
const WIDE = '(min-width: 1280px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** 화면이 보드 옆에 패널을 둘 만큼 넓은지. */
export function useWideScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

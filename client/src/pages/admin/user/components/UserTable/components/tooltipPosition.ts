/** 화면 가장자리, 가리키는 대상과 띄우는 간격(px). */
const EDGE = 8
const GAP = 4

interface Size {
  width: number
  height: number
}

/**
 * 말풍선을 화면 안에 놓는 자리(화면 기준 좌표).
 * 대상 아래에 두고, 아래가 모자라면 위에 둔다. 좌우는 화면 밖으로 나가지 않게 당긴다.
 */
export function placeTooltip(anchor: { left: number; top: number; bottom: number }, tooltip: Size, viewport: Size) {
  const left = Math.max(EDGE, Math.min(anchor.left, viewport.width - tooltip.width - EDGE))
  const below = anchor.bottom + GAP
  const fitsBelow = below + tooltip.height <= viewport.height - EDGE
  const top = fitsBelow ? below : Math.max(EDGE, anchor.top - GAP - tooltip.height)
  return { left, top }
}

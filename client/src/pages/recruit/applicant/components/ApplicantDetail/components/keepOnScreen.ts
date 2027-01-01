/** 버튼 아래의 작은 창이 화면 오른쪽을 벗어난 만큼 왼쪽으로 당긴다. */
export function keepOnScreen(popup: HTMLElement) {
  const over = popup.getBoundingClientRect().right - document.documentElement.clientWidth + 8
  if (over > 0) popup.style.marginLeft = `${-over}px`
}

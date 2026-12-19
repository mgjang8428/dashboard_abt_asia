/**
 * 브라우저 뒤로가기 연동.
 * 이 앱은 주소(URL)를 바꾸지 않고 화면을 바꾸므로, 화면을 하나 더 들어갈 때 기록을 직접 남겨야
 * 브라우저 뒤로가기로 이전 화면에 돌아올 수 있다.
 * GAS 웹앱은 iframe 안에서 돌아가서 google.script.history를 쓰고, 로컬 개발 서버에서는 window.history를 쓴다.
 */

export type HistoryState = { view: string } | null

interface GasHistory {
  push(state: HistoryState, query?: object, hash?: string): void
  setChangeHandler(handler: (event: { state: HistoryState }) => void): void
}

function getGasHistory(): GasHistory | undefined {
  const script = window.google?.script as { history?: GasHistory } | undefined
  return script?.history
}

/** 기록을 하나 남긴다. 이후 브라우저 뒤로가기를 누르면 이 기록 이전 상태로 돌아간다. */
export function pushHistory(state: HistoryState) {
  const gas = getGasHistory()
  if (gas) gas.push(state)
  else window.history.pushState(state, '')
}

/** 한 단계 뒤로 간다. 브라우저 뒤로가기 버튼을 누른 것과 같다. */
export function goBack() {
  window.history.back()
}

/** 뒤로가기/앞으로가기로 기록이 바뀔 때 handler를 부른다. 돌려준 함수를 부르면 해제된다. */
export function subscribeHistory(handler: (state: HistoryState) => void): () => void {
  const gas = getGasHistory()
  if (gas) {
    gas.setChangeHandler((event) => handler(event.state))
    return () => gas.setChangeHandler(() => {})
  }
  const listener = (event: PopStateEvent) => handler(event.state as HistoryState)
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}

/** GAS 웹앱 안에서 돌고 있는지. 로컬 개발 서버에서는 시트 대신 메모리에 저장한다. */
export const isGas = () => Boolean(window.google?.script)

/** 로컬 저장용 지금 시각. 예: 2026.12.19 14:32 (GAS에서는 서버가 정한다.) */
export function nowText(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
}

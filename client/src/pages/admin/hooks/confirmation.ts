/** 한 번 더 확인받을 동작. */
export interface Confirmation {
  title: string
  message: string
  confirmLabel: string
  /** 되돌릴 수 없는 큰 동작. 경고 표시와 빨간 버튼을 쓴다. */
  danger?: boolean
  run: () => void
}

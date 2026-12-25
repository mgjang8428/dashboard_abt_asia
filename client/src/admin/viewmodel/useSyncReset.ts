import { useState } from 'react'
import { isResetConfirmed, RESET_CONFIRM_WORD } from '../model/syncList.ts'

/** 동기화 초기화 경고 창의 입력. 창을 새로 그릴 때마다 비어 있다. */
export function useSyncReset() {
  const [input, setInput] = useState('')

  return {
    input,
    setInput,
    confirmWord: RESET_CONFIRM_WORD,
    confirmed: isResetConfirmed(input),
  }
}

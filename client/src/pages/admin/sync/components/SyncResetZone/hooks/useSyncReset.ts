import { useEffect, useState } from 'react'
import { ApiError } from '../../../../../../api/apiError.ts'
import { getSyncResetPreview } from '../../../../../../model/admin/syncApi.ts'
import {
  describeInvitationCount,
  isResetConfirmed,
  RESET_CONFIRM_WORD,
  type InvitationCount,
} from '../../../../../../model/admin/syncList.ts'

/**
 * 지워질 면접관 초대 수를 가져와 onLoaded에 넘긴다.
 * 돌려준 함수를 부르면 그 뒤에 온 응답은 버린다.
 */
export function loadInvitationCount(onLoaded: (invitations: InvitationCount) => void): () => void {
  let cancelled = false
  getSyncResetPreview().then(
    ({ invitations }) => {
      if (!cancelled) onLoaded({ state: 'ready', count: invitations })
    },
    (error: unknown) => {
      if (cancelled) return
      console.error(error)
      // 400은 초기화도 거부되는 이유라 그대로 보여준다
      const reason = error instanceof ApiError && error.status === 400 ? error.message : null
      onLoaded({ state: 'error', reason })
    },
  )
  return () => {
    cancelled = true
  }
}

/** 동기화 초기화 경고 창의 상태. 창을 새로 그릴 때마다 입력이 비고 초대 수를 다시 가져온다. */
export function useSyncReset() {
  const [input, setInput] = useState('')
  const [invitations, setInvitations] = useState<InvitationCount>({ state: 'loading' })

  useEffect(() => loadInvitationCount(setInvitations), [])

  return {
    input,
    setInput,
    confirmWord: RESET_CONFIRM_WORD,
    confirmed: isResetConfirmed(input),
    invitationNotice: describeInvitationCount(invitations),
  }
}

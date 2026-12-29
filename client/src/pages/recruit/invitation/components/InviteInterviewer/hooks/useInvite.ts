import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { displayName } from '../../../../../../model/displayName.ts'
import type { Invitation } from '../../../../../../model/recruit/invitationApi.ts'
import { createInviteStore } from '../../../../../../store/recruit/inviteStore.ts'
import { selectBoard } from '../../../../../../store/recruit/boardActions.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'

/** 초대 목록의 한 줄. */
export function toInterviewerRow({ invitation_id, name, email }: Invitation) {
  return {
    id: invitation_id,
    name: displayName(name, email) || '계정 없음',
    /** 이름 아래에 보여줄 값. 이름 자리에 이미 썼으면 null. */
    detail: name ? email || '계정 없음' : null,
  }
}

/** 면접관 초대 창의 상태와 동작. */
export function useInvite(postingId: string) {
  const [store] = useState(() =>
    createInviteStore({
      invite: (email, confirmation) =>
        useRecruitStore.getState().inviteInterviewer(postingId, email, confirmation),
      cancel: (invitationId) => useRecruitStore.getState().cancelInterviewer(postingId, invitationId),
    }),
  )
  const title = useRecruitStore((s) => selectBoard(s)?.posting.title ?? '')
  const invitations = useRecruitStore((s) => selectBoard(s)?.invitations)
  const saving = useRecruitStore((s) => s.savingInvitation)
  const email = useStore(store, (s) => s.email)
  const notice = useStore(store, (s) => s.notice)
  const error = useStore(store, (s) => s.error)
  const asking = useStore(store, (s) => s.asking)
  const cancelError = useStore(store, (s) => s.cancelError)

  useEffect(() => () => store.getState().close(), [store])

  return {
    title,
    rows: (invitations ?? []).map(toInterviewerRow),
    saving,
    email,
    canSubmit: !saving && email.trim() !== '',
    notice,
    error,
    asking,
    cancelError,
    change: (value: string) => store.getState().change(value),
    submit: () => void store.getState().submit(),
    pressEnter: (isComposing: boolean, repeat: boolean) => void store.getState().pressEnter(isComposing, repeat),
    activate: () => void store.getState().activate(),
    ask: (invitationId: number) => store.getState().ask(invitationId),
    keep: () => store.getState().keep(),
    cancel: () => void store.getState().cancel(),
  }
}

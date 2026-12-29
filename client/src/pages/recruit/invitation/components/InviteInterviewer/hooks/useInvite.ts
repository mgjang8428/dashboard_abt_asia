import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { displayName } from '../../../../../../model/displayName.ts'
import { getCandidates, type Invitation } from '../../../../../../model/recruit/invitationApi.ts'
import { createInviteStore, selectMatches, selectWaiting, type InviteNotice } from '../../../../../../store/recruit/inviteStore.ts'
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

/** 확인을 받는 안내. 계정이 있는 안내의 name은 이름 자리에 보여줄 값이다. */
export function toNoticeView(notice: InviteNotice | null): InviteNotice | null {
  if (!notice || notice.kind === 'NOT_REGISTERED') return notice
  return { ...notice, name: displayName(notice.name, notice.accountEmail) }
}

/** 면접관 초대 창의 상태와 동작. */
export function useInvite(postingId: string) {
  const [store] = useState(() =>
    createInviteStore({
      invite: (email, confirmation) =>
        useRecruitStore.getState().inviteInterviewer(postingId, email, confirmation),
      cancel: (invitationId) => useRecruitStore.getState().cancelInterviewer(postingId, invitationId),
      load: getCandidates,
      invitedEmails: () => selectBoard(useRecruitStore.getState())?.invitations?.map((i) => i.email) ?? [],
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

  const candidates = useStore(store, (s) => s.candidates)
  const loadFailed = useStore(store, (s) => s.loadFailed)
  const dismissed = useStore(store, (s) => s.dismissed)
  const highlighted = useStore(store, (s) => s.highlighted)

  useEffect(() => {
    void store.getState().load()
    return () => store.getState().close()
  }, [store])

  const invitedEmails = (invitations ?? []).map((invitation) => invitation.email)
  const matches = selectMatches({ candidates, email, dismissed }, invitedEmails).map((match) => ({
    email: match.email,
    name: displayName(match.name, match.email),
    /** 이름 옆에 보여줄 값. 이름 자리에 이미 썼으면 null. */
    detail: match.name ? match.email : null,
  }))

  return {
    title,
    rows: (invitations ?? []).map(toInterviewerRow),
    saving,
    email,
    canSubmit: !saving && email.trim() !== '',
    matches,
    highlighted,
    waiting: selectWaiting({ candidates, loadFailed, email, dismissed }),
    loadFailed,
    pick: (value: string) => store.getState().pick(value),
    pressArrow: (step: 1 | -1, isComposing: boolean) => store.getState().pressArrow(step, isComposing),
    pressEscape: () => store.getState().pressEscape(),
    notice: toNoticeView(notice),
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

import { createStore } from 'zustand/vanilla'
import { isEmail } from '../../model/recruit/invitation.ts'
import type { Confirmation, InviteResult } from '../../model/recruit/invitationApi.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'
import { reason } from './errorReason.ts'

/** 확인을 받아야 하는 안내. email은 안내를 받은 요청의 이메일이다. */
export type InviteNotice =
  | { kind: 'NOT_REGISTERED'; email: string; isCompanyEmail: boolean }
  | { kind: 'BLOCKED' | 'BLOCKED_INVITED'; email: string; accountId: number; name: string; accountEmail: string }

export interface InviteState {
  email: string
  notice: InviteNotice | null
  /** 초대하지 못한 이유. */
  error: string | null
  /** 취소할지 묻는 중인 초대의 번호. */
  asking: number | null
  /** 초대를 취소하지 못한 이유. */
  cancelError: string | null
  /** 이메일을 고치면 전에 나온 안내와 이유를 지운다. */
  change: (email: string) => void
  /** 초대 버튼. 처음 보는 이메일 안내가 나온 뒤에 누르면 등록하고 초대한다. */
  submit: () => Promise<void>
  /** 입력 칸의 Enter. 한글을 조합하는 중이거나 누르고 있는 것이면 아무것도 하지 않는다. */
  pressEnter: (isComposing: boolean, repeat?: boolean) => Promise<void>
  /** 차단 안내 상자의 버튼. 활성으로 바꾼다. */
  activate: () => Promise<void>
  ask: (invitationId: number) => void
  keep: () => void
  /** 확인 상자의 초대 취소. */
  cancel: () => Promise<void>
  /** 창이 닫히면 부른다. 뒤에 오는 결과는 버린다. */
  close: () => void
}

interface Options {
  /** 초대를 저장한다. 다른 저장이 끝나지 않아 보내지 않았으면 null. */
  invite: (email: string, confirmation?: Confirmation) => Promise<InviteResult | null>
  /** 초대를 취소한다. 다른 저장이 끝나지 않아 보내지 않았으면 false. */
  cancel: (invitationId: number) => Promise<boolean>
}

/** 면접관 초대 창의 상태와 동작. 창마다 하나씩 만든다. */
export function createInviteStore(options: Options) {
  // 창을 닫은 뒤에 온 결과를 버리려고 번호를 매긴다
  let session = 0
  // 응답이 오기 전에 누른 것은 확인으로 보지 않는다
  let sending = false

  return createStore<InviteState>()((set, get) => {
    async function send(email: string, confirmation?: Confirmation) {
      const opened = session
      sending = true
      set({ error: null, cancelError: null })
      try {
        const result = await options.invite(email, confirmation)
        if (!result || opened !== session) return
        if (result.result === 'NOT_REGISTERED') {
          set({ notice: { kind: result.result, email, isCompanyEmail: result.is_company_email } })
        } else if (result.result === 'BLOCKED' || result.result === 'BLOCKED_INVITED') {
          const { result: kind, account_id, name, email: accountEmail } = result
          set({ notice: { kind, email, accountId: account_id, name, accountEmail } })
        } else if (result.result === 'ALREADY_INVITED') {
          set({ notice: null, error: '이미 초대된 사람이에요' })
        } else {
          set({ email: '', notice: null })
        }
      } catch (error) {
        if (opened !== session) return
        console.error(error)
        // 상태가 바뀌었을 수 있으므로 다음에 누르면 처음부터 확인한다
        set({ notice: null, error: toErrorMessage(error) })
      } finally {
        sending = false
      }
    }

    return {
      email: '',
      notice: null,
      error: null,
      asking: null,
      cancelError: null,

      change(email) {
        set({ email, notice: null, error: null })
      },

      async submit() {
        const email = get().email.trim()
        if (sending || !email) return
        if (!isEmail(email)) return set({ notice: null, error: '이메일 형식이 올바르지 않아요' })
        const { notice } = get()
        const register = notice?.kind === 'NOT_REGISTERED' && notice.email === email
        await send(email, register ? { confirm: 'REGISTER' } : undefined)
      },

      async pressEnter(isComposing, repeat = false) {
        if (!isComposing && !repeat) await get().submit()
      },

      async activate() {
        const { notice } = get()
        if (sending || !notice || notice.kind === 'NOT_REGISTERED') return
        const confirm = notice.kind === 'BLOCKED' ? 'ACTIVATE' : 'ACTIVATE_ONLY'
        await send(notice.email, { confirm, account_id: notice.accountId })
      },

      ask(invitationId) {
        set({ asking: invitationId, cancelError: null })
      },

      keep() {
        set({ asking: null })
      },

      async cancel() {
        const { asking } = get()
        if (sending || asking === null) return
        const opened = session
        sending = true
        set({ cancelError: null })
        try {
          if ((await options.cancel(asking)) && opened === session) set({ asking: null })
        } catch (error) {
          if (opened !== session) return
          console.error(error)
          set({ asking: null, cancelError: reason(error, '초대를 취소하지 못했습니다. 다시 시도해 주세요') })
        } finally {
          sending = false
        }
      },

      close() {
        session++
      },
    }
  })
}

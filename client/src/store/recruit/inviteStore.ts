import { createStore } from 'zustand/vanilla'
import { isEmail, isSearchable, searchCandidates } from '../../model/recruit/invitation.ts'
import type { Candidate, Confirmation, InviteResult } from '../../model/recruit/invitationApi.ts'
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
  /** 추천할 사람 전체. 아직 받지 못했으면 null. */
  candidates: Candidate[] | null
  loadFailed: boolean
  /** 고르기, Esc, 초대로 추천 목록을 닫음. 글자를 고치면 다시 찾는다. */
  dismissed: boolean
  /** 방향키로 고른 사람의 이메일. */
  highlighted: string | null
  /** 창이 열리면 추천할 사람을 받는다. */
  load: () => Promise<void>
  /** 추천 목록에서 고른다. 이메일 칸만 채운다. */
  pick: (email: string) => void
  /** ↓는 1, ↑는 -1. 목록이 닫혀 있으면 ↓로 다시 연다. */
  pressArrow: (step: 1 | -1, isComposing: boolean) => void
  /** 떠 있는 추천 목록(받는 중 안내 포함)을 닫는다. 닫았으면 true이고, 창은 닫지 않아야 한다. */
  pressEscape: () => boolean
  /** 이메일을 고치면 전에 나온 안내와 이유를 지운다. */
  change: (email: string) => void
  /** 초대 버튼. 처음 보는 이메일 안내가 나온 뒤에 누르면 등록하고 초대한다. */
  submit: () => Promise<void>
  /** 입력 칸의 Enter. 고른 줄이 있으면 채우고, 없으면 초대한다. 한글을 조합하는 중이거나 누르고 있는 것이면 아무것도 하지 않는다. */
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
  /** 추천할 사람을 받는다. */
  load: () => Promise<Candidate[]>
  /** 이 공고에 이미 초대된 사람의 이메일. */
  invitedEmails: () => string[]
}

/** 지금 추천 목록에 보이는 사람. 비었으면 목록이 없다. */
export function selectMatches(
  { candidates, email, dismissed }: Pick<InviteState, 'candidates' | 'email' | 'dismissed'>,
  invitedEmails: string[],
): Candidate[] {
  return !candidates || dismissed ? [] : searchCandidates(candidates, email, invitedEmails)
}

/** 추천할 사람을 기다리고 있다고 알릴지. */
export function selectWaiting({
  candidates,
  loadFailed,
  email,
  dismissed,
}: Pick<InviteState, 'candidates' | 'loadFailed' | 'email' | 'dismissed'>): boolean {
  return !candidates && !loadFailed && !dismissed && isSearchable(email)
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

    const matches = () => selectMatches(get(), options.invitedEmails())

    return {
      candidates: null,
      loadFailed: false,
      dismissed: false,
      highlighted: null,
      email: '',
      notice: null,
      error: null,
      asking: null,
      cancelError: null,

      async load() {
        const opened = session
        try {
          const candidates = await options.load()
          if (opened === session) set({ candidates })
        } catch (error) {
          if (opened !== session) return
          console.error(error)
          set({ loadFailed: true })
        }
      },

      pick(email) {
        if (sending) return
        set({ email, notice: null, error: null, dismissed: true, highlighted: null })
      },

      pressArrow(step, isComposing) {
        if (isComposing || sending) return
        if (get().dismissed) {
          if (step === 1) set({ dismissed: false })
          return
        }
        const emails = matches().map((match) => match.email)
        const current = emails.indexOf(get().highlighted ?? '')
        const next = Math.max(-1, Math.min(current + step, emails.length - 1))
        set({ highlighted: emails[next] ?? null })
      },

      pressEscape() {
        if (matches().length === 0 && !selectWaiting(get())) return false
        set({ dismissed: true, highlighted: null })
        return true
      },

      change(email) {
        set({ email, notice: null, error: null, dismissed: false, highlighted: null })
      },

      async submit() {
        const email = get().email.trim()
        if (sending || !email) return
        set({ dismissed: true, highlighted: null })
        if (!isEmail(email)) return set({ notice: null, error: '이메일 형식이 올바르지 않아요' })
        const { notice } = get()
        const register = notice?.kind === 'NOT_REGISTERED' && notice.email === email
        await send(email, register ? { confirm: 'REGISTER' } : undefined)
      },

      async pressEnter(isComposing, repeat = false) {
        if (isComposing || repeat) return
        const picked = matches().find((match) => match.email === get().highlighted)
        if (picked) return get().pick(picked.email)
        await get().submit()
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

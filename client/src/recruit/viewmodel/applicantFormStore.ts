import { createStore } from 'zustand/vanilla'
import { toErrorMessage } from '../../admin/viewmodel/errorMessage.ts'
import type { NewApplicant } from '../model/applicantApi.ts'
import {
  emptyApplicantForm,
  hasSameName,
  isChanged,
  toNewApplicant,
  type ApplicantForm,
} from '../model/applicantForm.ts'

export interface ApplicantFormState {
  form: ApplicantForm
  saving: boolean
  error: string | null
  /** duplicate: 같은 이름이 있는데 등록할지, discard: 입력한 내용을 버리고 닫을지 */
  confirming: 'duplicate' | 'discard' | null
  /** 창을 닫아도 되는 상태. 저장했거나 닫기로 했다. */
  done: boolean
  change: (field: keyof ApplicantForm, value: string) => void
  submit: () => Promise<void>
  /** 같은 이름 확인에서 그래도 등록한다. */
  confirmDuplicate: () => Promise<void>
  /** 취소나 Esc. 입력한 내용이 있으면 한 번 더 묻고, 저장 중에는 닫지 않는다. */
  requestClose: () => void
  confirmDiscard: () => void
  cancelConfirm: () => void
}

interface Options {
  postingId: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  today: string
  save: (applicant: NewApplicant) => Promise<void>
}

/** 지원자 등록 창의 상태와 동작. 창마다 하나씩 만든다. */
export function createApplicantFormStore({ postingId, names, today, save }: Options) {
  const initial = emptyApplicantForm(today)

  return createStore<ApplicantFormState>()((set, get) => {
    /** 한 번에 하나만 보낸다. 실패하면 입력한 값은 두고 이유를 보여준다. */
    async function send(applicant: NewApplicant) {
      set({ saving: true, error: null })
      try {
        await save(applicant)
        set({ saving: false, done: true })
      } catch (error) {
        console.error(error)
        set({ saving: false, error: toErrorMessage(error) })
      }
    }

    return {
      form: initial,
      saving: false,
      error: null,
      confirming: null,
      done: false,

      change(field, value) {
        set({ form: { ...get().form, [field]: value } })
      },

      async submit() {
        if (get().saving || get().done) return
        const applicant = toNewApplicant(get().form, postingId)
        if (typeof applicant === 'string') return set({ error: applicant })
        if (hasSameName(names, applicant.name)) return set({ confirming: 'duplicate', error: null })
        await send(applicant)
      },

      async confirmDuplicate() {
        if (get().confirming !== 'duplicate') return
        set({ confirming: null })
        const applicant = toNewApplicant(get().form, postingId)
        if (typeof applicant !== 'string') await send(applicant)
      },

      requestClose() {
        if (get().saving) return
        if (isChanged(get().form, initial)) set({ confirming: 'discard' })
        else set({ done: true })
      },

      confirmDiscard() {
        set({ confirming: null, done: true })
      },

      cancelConfirm() {
        set({ confirming: null })
      },
    }
  })
}

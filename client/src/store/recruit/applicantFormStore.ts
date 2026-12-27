import { createStore } from 'zustand/vanilla'
import { toErrorMessage } from '../../model/errorMessage.ts'
import type { ApplicantProfile, NewApplicant } from '../../model/recruit/applicantApi.ts'
import {
  emptyApplicantForm,
  hasSameName,
  isChanged,
  toChanges,
  toNewApplicant,
  type ApplicantForm,
} from '../../model/recruit/applicantForm.ts'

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

interface FormOptions<T> {
  initial: ApplicantForm
  /** 보낼 값. 문자열은 안내 문구이고, null은 보낼 것이 없어 바로 닫는다. */
  toPayload: (form: ApplicantForm) => T | string | null
  isDirty: (form: ApplicantForm) => boolean
  /** 보내기 전에 같은 이름인지 물어야 하는지. */
  isDuplicate?: (payload: T) => boolean
  save: (payload: T) => Promise<void>
}

/** 지원자 입력 창의 상태와 동작. 창마다 하나씩 만든다. */
function createFormStore<T extends object>({ initial, toPayload, isDirty, isDuplicate, save }: FormOptions<T>) {
  return createStore<ApplicantFormState>()((set, get) => {
    /** 한 번에 하나만 보낸다. 실패하면 입력한 값은 두고 이유를 보여준다. */
    async function send(payload: T) {
      set({ saving: true, error: null })
      try {
        await save(payload)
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
        const payload = toPayload(get().form)
        if (payload === null) return set({ done: true })
        if (typeof payload === 'string') return set({ error: payload })
        if (isDuplicate?.(payload)) return set({ confirming: 'duplicate', error: null })
        await send(payload)
      },

      async confirmDuplicate() {
        if (get().confirming !== 'duplicate') return
        set({ confirming: null })
        const payload = toPayload(get().form)
        if (payload !== null && typeof payload !== 'string') await send(payload)
      },

      requestClose() {
        if (get().saving) return
        if (isDirty(get().form)) set({ confirming: 'discard' })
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

/** 지원자 등록 창. */
export function createApplicantFormStore({ postingId, names, today, save }: Options) {
  const initial = emptyApplicantForm(today)

  return createFormStore<NewApplicant>({
    initial,
    toPayload: (form) => toNewApplicant(form, postingId),
    isDirty: (form) => isChanged(form, initial),
    isDuplicate: (applicant) => hasSameName(names, applicant.name),
    save,
  })
}

/** 정보 수정 창. 고친 항목만 보내고, 같은 이름은 묻지 않는다. */
export function createApplicantEditStore(
  initial: ApplicantForm,
  save: (changes: Partial<ApplicantProfile>) => Promise<void>,
) {
  return createFormStore<Partial<ApplicantProfile>>({
    initial,
    toPayload: (form) => {
      const changes = toChanges(form, initial)
      return typeof changes !== 'string' && Object.keys(changes).length === 0 ? null : changes
    },
    isDirty: (form) => {
      const changes = toChanges(form, initial)
      return typeof changes === 'string' || Object.keys(changes).length > 0
    },
    save,
  })
}

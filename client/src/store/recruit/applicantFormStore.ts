import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../api/apiError.ts'
import { toErrorMessage } from '../../model/errorMessage.ts'
import { extractResume, type ApplicantProfile, type NewApplicant, type ResumeExtract } from '../../model/recruit/applicantApi.ts'
import {
  emptyApplicantForm,
  hasSameName,
  isChanged,
  toChanges,
  toNewApplicant,
  type ApplicantForm,
} from '../../model/recruit/applicantForm.ts'
import {
  addResume,
  AUTOFILL_FIELDS,
  removeResume,
  type AutofillField,
  type AutofillMarks,
  type ResumeResults,
  type ResumeSource,
} from '../../model/recruit/resumeAutofill.ts'
import { checkResumeFile, toBase64 } from '../../model/recruit/resumeFile.ts'

const READ_FAILED = '파일을 읽지 못했습니다. 직접 적어 주세요'
const NOTHING_FOUND = '채울 값을 찾지 못했습니다. 직접 적어 주세요'

/** 고른 파일 하나의 상태. error는 읽지 못한 이유이고 status가 failed일 때만 있다. */
export interface ResumeFileState {
  name: string
  status: 'reading' | 'done' | 'failed'
  error?: string
}

/** PDF를 읽는다. file은 base64다. */
type Extract = (file: string) => Promise<ResumeExtract>

export interface ApplicantFormState {
  form: ApplicantForm
  saving: boolean
  error: string | null
  /** duplicate: 같은 이름이 있는데 등록할지, discard: 입력한 내용을 버리고 닫을지 */
  confirming: 'duplicate' | 'discard' | null
  /** 창을 닫아도 되는 상태. 저장했거나 닫기로 했다. */
  done: boolean
  /** 고른 파일. 고르지 않은 종류는 없다. */
  files: Partial<Record<ResumeSource, ResumeFileState>>
  /** 지금 고른 파일들에서 읽은 값. */
  results: ResumeResults
  /** 자동으로 바꾼 뒤 고치지 않은 칸. */
  marks: AutofillMarks
  /** 파일을 골라 읽는다. 앞에 고른 파일이 있으면 먼저 뺀다. 저장하는 동안에는 고를 수 없다. */
  pickFile: (source: ResumeSource, file: File) => Promise<void>
  /** 읽기 취소와 빼기. 늦게 오는 결과는 버린다. */
  removeFile: (source: ResumeSource) => void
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
  extract?: Extract
}

interface FormOptions<T> {
  initial: ApplicantForm
  /** 보낼 값. 문자열은 안내 문구이고, null은 보낼 것이 없어 바로 닫는다. */
  toPayload: (form: ApplicantForm) => T | string | null
  isDirty: (form: ApplicantForm) => boolean
  /** 보내기 전에 같은 이름인지 물어야 하는지. */
  isDuplicate?: (payload: T) => boolean
  save: (payload: T) => Promise<void>
  extract: Extract
}

/** 읽는 중인 파일이 있는지. 있으면 저장하지 않는다. */
export function selectReading({ files }: Pick<ApplicantFormState, 'files'>): boolean {
  return Object.values(files).some((file) => file.status === 'reading')
}

function isAutofillField(field: keyof ApplicantForm): field is AutofillField {
  return (AUTOFILL_FIELDS as readonly string[]).includes(field)
}

/** 지원자 입력 창의 상태와 동작. 창마다 하나씩 만든다. */
function createFormStore<T extends object>({ initial, toPayload, isDirty, isDuplicate, save, extract }: FormOptions<T>) {
  return createStore<ApplicantFormState>()((set, get) => {
    // 취소했거나 다른 파일을 고른 뒤에 온 결과를 버리려고 번호를 매긴다
    const reads: Record<ResumeSource, number> = { resume: 0, portfolio: 0 }

    function setFile(source: ResumeSource, file: ResumeFileState) {
      set({ files: { ...get().files, [source]: file } })
    }

    /** 그 파일을 빼고, 그 파일에서 채운 칸을 되돌린다. */
    function drop(source: ResumeSource) {
      reads[source]++
      const files = { ...get().files }
      const results = { ...get().results }
      delete files[source]
      delete results[source]
      set({ files, results, ...removeResume({ form: get().form, marks: get().marks }, results) })
    }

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
      files: {},
      results: {},
      marks: {},

      async pickFile(source, file) {
        if (get().saving || get().done) return
        drop(source)
        const read = reads[source]
        const { name } = file
        // 창을 닫은 뒤에 온 결과도 버린다
        const isStale = () => read !== reads[source] || get().done
        const fail = (error: string) => setFile(source, { name, status: 'failed', error })

        setFile(source, { name, status: 'reading' })
        try {
          const problem = await checkResumeFile(file)
          if (isStale()) return
          if (problem) return fail(problem)
          const data = await toBase64(file)
          if (isStale()) return
          const result = await extract(data)
          if (isStale()) return
          const results = { ...get().results, [source]: result }
          set({ results, ...addResume({ form: get().form, marks: get().marks }, results, source) })
          const found = AUTOFILL_FIELDS.some((field) => result[field])
          if (found) setFile(source, { name, status: 'done' })
          else fail(NOTHING_FOUND)
        } catch (error) {
          // 파일 이름이나 읽은 값이 섞일 수 있어 console에 남기지 않는다
          if (isStale()) return
          fail(error instanceof ApiError && error.status < 500 ? error.message : READ_FAILED)
        }
      },

      removeFile(source) {
        if (get().saving || get().done) return
        drop(source)
      },

      change(field, value) {
        const marks = { ...get().marks }
        if (isAutofillField(field)) delete marks[field]
        set({ form: { ...get().form, [field]: value }, marks })
      },

      async submit() {
        if (get().saving || get().done || selectReading(get())) return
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
export function createApplicantFormStore({ postingId, names, today, save, extract = extractResume }: Options) {
  const initial = emptyApplicantForm(today)

  return createFormStore<NewApplicant>({
    initial,
    toPayload: (form) => toNewApplicant(form, postingId),
    isDirty: (form) => isChanged(form, initial),
    isDuplicate: (applicant) => hasSameName(names, applicant.name),
    save,
    extract,
  })
}

/** 정보 수정 창. 고친 항목만 보내고, 같은 이름은 묻지 않는다. */
export function createApplicantEditStore(
  initial: ApplicantForm,
  save: (changes: Partial<ApplicantProfile>) => Promise<void>,
  extract: Extract = extractResume,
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
    extract,
  })
}

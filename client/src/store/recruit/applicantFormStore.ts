import { createStore } from 'zustand/vanilla'
import { ApiError } from '../../api/apiError.ts'
import { getAiSetting, isAiEnabled, type AiProvider, type AiSetting } from '../../model/aiProvider.ts'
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
} from '../../model/recruit/resumeAutofill.ts'
import { addSkills } from '../../model/recruit/skill.ts'
import { checkResumeFile, toBase64 } from '../../model/recruit/resumeFile.ts'

const READ_FAILED = '파일을 읽지 못했습니다. 직접 적어 주세요'
const NOTHING_FOUND = '채울 값을 찾지 못했습니다. 직접 적어 주세요'
const ONE_FILE_ONLY = '파일을 하나만 올려 주세요'

/** 고른 파일 하나의 상태. error는 읽지 못한 이유이고 status가 failed일 때만 있다. */
export interface ResumeFileState {
  name: string
  /** 읽는 AI. 읽는 동안에는 보낸 AI이고, 다 읽으면 실제로 읽은 AI다. */
  provider: AiProvider
  status: 'reading' | 'done' | 'failed'
  error?: string
  /** PDF가 아니거나 너무 커서 보내지 않은 파일. */
  rejected?: true
}

/** 창이 쓰는 AI. checking: 확인 중, failed: 확인 실패, off: AI 기능이 꺼짐 */
export type FormAi = { status: 'checking' | 'failed' | 'off' } | { status: 'on'; provider: AiProvider }

/** PDF를 읽는다. file은 base64이고 provider는 화면에 보인 AI다. */
type Extract = (file: string, provider: AiProvider) => Promise<ResumeExtract>

type LoadAiSetting = () => Promise<AiSetting>

export interface ApplicantFormState {
  form: ApplicantForm
  saving: boolean
  error: string | null
  /** duplicate: 같은 이름이 있는데 등록할지, discard: 입력한 내용을 버리고 닫을지 */
  confirming: 'duplicate' | 'discard' | null
  /** 창을 닫아도 되는 상태. 저장했거나 닫기로 했다. */
  done: boolean
  ai: FormAi
  /** 고른 파일. 고르지 않았으면 null이다. */
  file: ResumeFileState | null
  /** 미리보기로 보여줄 파일. PDF로 확인한 파일만 담는다. */
  previewFile: File | null
  /** 지금 고른 파일에서 읽은 값. 아직 읽지 못했으면 null이다. */
  result: ResumeExtract | null
  /** 자동으로 바꾼 뒤 고치지 않은 칸. */
  marks: AutofillMarks
  /** 스킬 알약. */
  skills: string[]
  /** 스킬 칸에 적다 만 글자. */
  skillDraft: string
  /** 놓은 파일을 받지 못한 이유. */
  dropError: string | null
  /** 지금 AI를 불러온다. 창을 열 때와 다시 시도에 쓴다. */
  loadAi: () => Promise<void>
  /** 파일을 골라 읽는다. 앞에 고른 파일이 있으면 먼저 뺀다. AI 기능이 켜져 있지 않거나 저장하는 동안에는 고를 수 없다. */
  pickFile: (file: File) => Promise<void>
  /** 끌어다 놓은 파일. 하나면 고른 것과 같고, 여러 개면 읽지 않고 알린다. */
  dropFiles: (files: File[]) => Promise<void>
  /** 읽기 취소와 빼기. 늦게 오는 결과는 버린다. */
  removeFile: () => void
  change: (field: keyof ApplicantForm, value: string) => void
  /** 스킬 칸에 적는다. 쉼표가 있으면 알약으로 만든다. */
  typeSkill: (text: string) => void
  /** 적다 만 글자를 알약으로 만든다. */
  commitSkill: () => void
  removeSkill: (skill: string) => void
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
  loadSetting?: LoadAiSetting
}

interface FormOptions<T> {
  initial: ApplicantForm
  /** 창을 열 때의 스킬 알약. */
  initialSkills?: string[]
  /** 보낼 값. 문자열은 안내 문구이고, null은 보낼 것이 없어 바로 닫는다. */
  toPayload: (form: ApplicantForm, skills: string[]) => T | string | null
  isDirty: (form: ApplicantForm, skills: string[]) => boolean
  /** 보내기 전에 같은 이름인지 물어야 하는지. */
  isDuplicate?: (payload: T) => boolean
  save: (payload: T) => Promise<void>
  extract: Extract
  loadSetting: LoadAiSetting
}

/** 파일을 읽는 중인지. 읽는 중이면 저장하지 않는다. */
export function selectReading({ file }: Pick<ApplicantFormState, 'file'>): boolean {
  return file?.status === 'reading'
}

function isAutofillField(field: keyof ApplicantForm): field is AutofillField {
  return (AUTOFILL_FIELDS as readonly string[]).includes(field)
}

/** 지원자 입력 창의 상태와 동작. 창마다 하나씩 만든다. */
function createFormStore<T extends object>({ initial, initialSkills = [], toPayload, isDirty, isDuplicate, save, extract, loadSetting }: FormOptions<T>) {
  return createStore<ApplicantFormState>()((set, get) => {
    // 취소했거나 다른 파일을 고른 뒤에 온 결과를 버리려고 번호를 매긴다
    let reads = 0
    // 다시 불러오는 동안 온 이전 응답을 버리려고 번호를 매긴다
    let aiLoads = 0

    /** 지금 파일을 받을 수 있으면 읽을 AI를, 아니면 null을 돌려준다. */
    function pickableProvider(): AiProvider | null {
      const { ai, saving, done } = get()
      return ai.status === 'on' && !saving && !done ? ai.provider : null
    }

    /** 앞에 고른 파일의 읽기를 버리고, 그 파일에서 채운 칸을 되돌린다. 미리보기는 남긴다. */
    function drop() {
      reads++
      set({ file: null, result: null, dropError: null, ...removeResume({ form: get().form, marks: get().marks }) })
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
      ai: { status: 'checking' },
      file: null,
      previewFile: null,
      result: null,
      marks: {},
      skills: initialSkills,
      skillDraft: '',
      dropError: null,

      async loadAi() {
        if (get().done) return
        const load = ++aiLoads
        const isStale = () => load !== aiLoads || get().done
        set({ ai: { status: 'checking' } })
        try {
          const setting = await loadSetting()
          if (isStale()) return
          // 켜져 있으면 고른 AI가 있다
          set({ ai: isAiEnabled(setting) ? { status: 'on', provider: setting.provider! } : { status: 'off' } })
        } catch (error) {
          if (isStale()) return
          console.error(error)
          set({ ai: { status: 'failed' } })
        }
      },

      async pickFile(picked) {
        const provider = pickableProvider()
        if (!provider) return
        // 앞의 미리보기는 새 파일을 확인할 때까지 둔다. 그사이에 창이 좁아졌다 넓어지지 않는다
        drop()
        const read = reads
        const { name } = picked
        // 창을 닫은 뒤에 온 결과도 버린다
        const isStale = () => read !== reads || get().done
        const fail = (error: string, by = provider) => set({ file: { name, provider: by, status: 'failed', error } })

        set({ file: { name, provider, status: 'reading' } })
        try {
          const problem = await checkResumeFile(picked)
          if (isStale()) return
          if (problem) {
            return set({ file: { name, provider, status: 'failed', error: problem, rejected: true }, previewFile: null })
          }
          set({ previewFile: picked })
          const data = await toBase64(picked)
          if (isStale()) return
          const result = await extract(data, provider)
          if (isStale()) return
          set({ result, ...addResume({ form: get().form, marks: get().marks }, result) })
          const found = AUTOFILL_FIELDS.some((field) => result[field])
          if (found) set({ file: { name, provider: result.provider, status: 'done' } })
          else fail(NOTHING_FOUND, result.provider)
        } catch (error) {
          // 파일 이름이나 읽은 값이 섞일 수 있어 console에 남기지 않는다
          if (isStale()) return
          // 파일을 확인하지 못했으면 앞의 미리보기를 남기지 않는다
          if (get().previewFile !== picked) set({ previewFile: null })
          fail(error instanceof ApiError && error.status < 500 ? error.message : READ_FAILED)
          // 창을 연 뒤에 설정이 바뀌었을 수 있다. 안내와 입력한 값은 그대로 둔다
          if (error instanceof ApiError && error.status === 400) await get().loadAi()
        }
      },

      async dropFiles(files) {
        if (!pickableProvider() || files.length === 0) return
        if (files.length > 1) return set({ dropError: ONE_FILE_ONLY })
        await get().pickFile(files[0])
      },

      removeFile() {
        if (get().saving || get().done) return
        drop()
        set({ previewFile: null })
      },

      change(field, value) {
        const marks = { ...get().marks }
        if (isAutofillField(field)) delete marks[field]
        set({ form: { ...get().form, [field]: value }, marks })
      },

      typeSkill(text) {
        set({ skillDraft: text })
        // 한 줄 입력 칸이라 줄바꿈은 들어오지 않는다
        if (text.includes(',')) get().commitSkill()
      },

      commitSkill() {
        set({ skills: addSkills(get().skills, get().skillDraft), skillDraft: '' })
      },

      removeSkill(skill) {
        set({ skills: get().skills.filter((item) => item !== skill) })
      },

      async submit() {
        if (get().saving || get().done || selectReading(get())) return
        get().commitSkill()
        const payload = toPayload(get().form, get().skills)
        if (payload === null) return set({ done: true })
        if (typeof payload === 'string') return set({ error: payload })
        if (isDuplicate?.(payload)) return set({ confirming: 'duplicate', error: null })
        await send(payload)
      },

      async confirmDuplicate() {
        if (get().confirming !== 'duplicate') return
        set({ confirming: null })
        const payload = toPayload(get().form, get().skills)
        if (payload !== null && typeof payload !== 'string') await send(payload)
      },

      requestClose() {
        if (get().saving) return
        if (isDirty(get().form, addSkills(get().skills, get().skillDraft))) set({ confirming: 'discard' })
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
export function createApplicantFormStore({
  postingId,
  names,
  today,
  save,
  extract = extractResume,
  loadSetting = getAiSetting,
}: Options) {
  const initial = emptyApplicantForm(today)

  return createFormStore<NewApplicant>({
    initial,
    toPayload: (form, skills) => toNewApplicant(form, postingId, skills),
    isDirty: (form, skills) => skills.length > 0 || isChanged(form, initial),
    isDuplicate: (applicant) => hasSameName(names, applicant.name),
    save,
    extract,
    loadSetting,
  })
}

interface EditOptions {
  initial: ApplicantForm
  /** 저장되어 있는 스킬. */
  skills: string[]
  save: (changes: Partial<ApplicantProfile>) => Promise<void>
  extract?: Extract
  loadSetting?: LoadAiSetting
}

/** 정보 수정 창. 고친 항목만 보내고, 같은 이름은 묻지 않는다. */
export function createApplicantEditStore({
  initial,
  skills: initialSkills,
  save,
  extract = extractResume,
  loadSetting = getAiSetting,
}: EditOptions) {
  const changesOf = (form: ApplicantForm, skills: string[]) => toChanges(form, initial, skills, initialSkills)

  return createFormStore<Partial<ApplicantProfile>>({
    initial,
    initialSkills,
    toPayload: (form, skills) => {
      const changes = changesOf(form, skills)
      return typeof changes !== 'string' && Object.keys(changes).length === 0 ? null : changes
    },
    isDirty: (form, skills) => {
      const changes = changesOf(form, skills)
      return typeof changes === 'string' || Object.keys(changes).length > 0
    },
    save,
    extract,
    loadSetting,
  })
}

import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { AI_NAMES } from '../../../../model/aiProvider.ts'
import type { ApplicantProfile, NewApplicant, ResumeExtract } from '../../../../model/recruit/applicantApi.ts'
import { koreanDate, MAX_LENGTHS, toEditForm, unreadableFields, type ApplicantForm } from '../../../../model/recruit/applicantForm.ts'
import type { Applicant } from '../../../../model/recruit/postingApi.ts'
import { AUTOFILL_FIELDS, type AutofillField } from '../../../../model/recruit/resumeAutofill.ts'
import {
  createApplicantEditStore,
  createApplicantFormStore,
  selectReading,
} from '../../../../store/recruit/applicantFormStore.ts'
import { useRecruitStore } from '../../../../store/recruit/recruitStore.ts'

interface Options {
  postingId: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
}

const FIELD_LABELS: Record<AutofillField, string> = {
  name: '이름',
  email: '이메일',
  career_summary: '경력 요약',
  desired_salary: '희망 연봉',
}

// 칸 이름은 모두 받침으로 끝나 조사가 같다
const fieldNames = (fields: AutofillField[]) => fields.map((field) => FIELD_LABELS[field]).join(', ')

/** 읽은 결과의 칸을 바꾼 칸, 찾지 못한 칸, 직접 확인할 칸으로 나눈다. */
function sortFields(result: ResumeExtract) {
  const changed = AUTOFILL_FIELDS.filter((field) => result[field])
  const empty = AUTOFILL_FIELDS.filter((field) => !result[field])
  const invalid = empty.filter((field) => result.invalid_fields.includes(field))
  const missing = empty.filter((field) => !invalid.includes(field))
  return { changed, missing, invalid }
}

/** 등록 창에서 못 찾은 칸을 알리는 글. 바꾸거나 직접 확인할 칸이 없으면 파일 옆의 안내만 보인다. */
export function toResumeNotes(result: ResumeExtract | null): string[] {
  if (!result) return []
  const { changed, missing, invalid } = sortFields(result)
  if (changed.length === 0 && invalid.length === 0) return []
  return [
    missing.length > 0 && `${fieldNames(missing)}은 찾지 못했습니다.`,
    invalid.length > 0 && `${fieldNames(invalid)}은 직접 확인해 주세요.`,
  ].filter((note) => note !== false)
}

/** 다 읽은 뒤의 안내. 바꾸거나 직접 확인할 칸이 없으면 null이고, 파일 옆의 안내만 보인다. */
export function toResumeNotice(result: ResumeExtract | null): string | null {
  if (!result) return null
  const { changed, invalid } = sortFields(result)
  if (changed.length === 0 && invalid.length === 0) return null

  return [
    changed.length > 0 && `${fieldNames(changed)}을 바꿨습니다.`,
    ...toResumeNotes(result),
    changed.length > 0 && `${AI_NAMES[result.provider]}가 읽은 값이라 틀릴 수 있으니 PDF와 비교한 뒤 저장해 주세요`,
  ]
    .filter(Boolean)
    .join(' ')
}

/** 입력 창의 store를 화면에 연결한다. */
function useFormStore(store: ReturnType<typeof createApplicantFormStore>) {
  const form = useStore(store, (s) => s.form)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)
  const confirming = useStore(store, (s) => s.confirming)
  const done = useStore(store, (s) => s.done)
  const ai = useStore(store, (s) => s.ai)
  const file = useStore(store, (s) => s.file)
  const result = useStore(store, (s) => s.result)
  const marks = useStore(store, (s) => s.marks)
  const reading = useStore(store, selectReading)

  // 창을 열면 지금 AI를 불러온다
  useEffect(() => {
    void store.getState().loadAi()
  }, [store])

  return {
    maxLengths: MAX_LENGTHS,
    form,
    saving,
    error,
    confirming,
    done,
    ai,
    file,
    /** 칸에 넣은 값을 읽은 AI. 읽은 결과가 없으면 null이다. */
    readBy: result?.provider ?? null,
    marks,
    reading,
    retryAi: () => void store.getState().loadAi(),
    pickFile: (picked: File) => void store.getState().pickFile(picked),
    removeFile: () => store.getState().removeFile(),
    /** 화면이 다시 그려지기 전에도 닫아도 되는지 알 수 있게 store에서 바로 읽는다. */
    isDone: () => store.getState().done,
    change: (field: keyof ApplicantForm, value: string) => store.getState().change(field, value),
    submit: () => void store.getState().submit(),
    confirmDuplicate: () => void store.getState().confirmDuplicate(),
    requestClose: () => store.getState().requestClose(),
    confirmDiscard: () => store.getState().confirmDiscard(),
    cancelConfirm: () => store.getState().cancelConfirm(),
  }
}

export type ApplicantFormModel = ReturnType<typeof useFormStore> & {
  /** 지원일로 고를 수 있는 마지막 날. */
  today: string
}

export type RegisterFormModel = ReturnType<typeof useApplicantForm>

/** unreadable은 창의 model과 따로 넘긴다. */
export type ApplicantEditModel = Omit<ReturnType<typeof useApplicantEdit>, 'unreadable'>

/** 지원자 등록 창의 상태와 동작. */
export function useApplicantForm({ postingId, names, onSave }: Options) {
  const [today] = useState(() => koreanDate(new Date()))
  const [store] = useState(() => createApplicantFormStore({ postingId, names, today, save: onSave }))

  const model = useFormStore(store)
  const skills = useStore(store, (s) => s.skills)
  const skillDraft = useStore(store, (s) => s.skillDraft)
  const dropError = useStore(store, (s) => s.dropError)
  const result = useStore(store, (s) => s.result)
  const previewFile = useStore(store, (s) => s.previewFile)

  return {
    today,
    ...model,
    skills,
    skillDraft,
    dropError,
    previewFile,
    /** 못 찾은 칸을 알리는 글. 다 읽기 전에는 알리지 않는다. */
    resumeNotes: model.reading ? [] : toResumeNotes(result),
    dropFiles: (files: File[]) => void store.getState().dropFiles(files),
    typeSkill: (text: string) => store.getState().typeSkill(text),
    commitSkill: () => store.getState().commitSkill(),
    removeSkill: (skill: string) => store.getState().removeSkill(skill),
  }
}

/** 정보 수정 창의 상태와 동작. 창을 열 때의 값을 채우고, 그때의 수정시각을 함께 보낸다. */
export function useApplicantEdit(
  applicant: Applicant,
  onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>,
) {
  const [today] = useState(() => koreanDate(new Date()))
  const [unreadable] = useState(() => unreadableFields(applicant))
  const [store] = useState(() =>
    createApplicantEditStore(toEditForm(applicant), (changes) =>
      onSave(applicant.applicant_id, applicant.updated_at ?? '', changes),
    ),
  )

  // 창이 열려 있는 동안에는 보드를 새로 받은 것으로 바꾸지 않는다
  useEffect(() => {
    useRecruitStore.getState().setEditOpen(true)
    return () => useRecruitStore.getState().setEditOpen(false)
  }, [])

  const model = useFormStore(store)
  const result = useStore(store, (s) => s.result)

  return {
    today,
    unreadable,
    ...model,
    /** 다 읽은 뒤의 안내. 다 읽기 전에는 알리지 않는다. */
    resumeNotice: model.reading ? null : toResumeNotice(result),
  }
}

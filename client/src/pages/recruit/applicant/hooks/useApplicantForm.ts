import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { ApplicantProfile, NewApplicant } from '../../../../model/recruit/applicantApi.ts'
import { koreanDate, MAX_LENGTHS, toEditForm, unreadableFields, type ApplicantForm } from '../../../../model/recruit/applicantForm.ts'
import type { Applicant } from '../../../../model/recruit/postingApi.ts'
import { createApplicantEditStore, createApplicantFormStore } from '../../../../store/recruit/applicantFormStore.ts'
import { useRecruitStore } from '../../../../store/recruit/recruitStore.ts'

interface Options {
  postingId: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
}

/** 입력 창의 store를 화면에 연결한다. */
function useFormStore(store: ReturnType<typeof createApplicantFormStore>) {
  const form = useStore(store, (s) => s.form)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)
  const confirming = useStore(store, (s) => s.confirming)
  const done = useStore(store, (s) => s.done)

  return {
    maxLengths: MAX_LENGTHS,
    form,
    saving,
    error,
    confirming,
    done,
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

/** 지원자 등록 창의 상태와 동작. */
export function useApplicantForm({ postingId, names, onSave }: Options): ApplicantFormModel {
  const [today] = useState(() => koreanDate(new Date()))
  const [store] = useState(() => createApplicantFormStore({ postingId, names, today, save: onSave }))

  return { today, ...useFormStore(store) }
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

  return { today, unreadable, ...useFormStore(store) }
}

import { useState } from 'react'
import { useStore } from 'zustand'
import type { NewApplicant } from '../model/applicantApi.ts'
import { koreanDate, MAX_LENGTHS, type ApplicantForm } from '../model/applicantForm.ts'
import { createApplicantFormStore } from './applicantFormStore.ts'

interface Options {
  postingId: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
}

/** 지원자 등록 창의 상태와 동작. */
export function useApplicantForm({ postingId, names, onSave }: Options) {
  const [today] = useState(() => koreanDate(new Date()))
  const [store] = useState(() => createApplicantFormStore({ postingId, names, today, save: onSave }))
  const form = useStore(store, (s) => s.form)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)
  const confirming = useStore(store, (s) => s.confirming)
  const done = useStore(store, (s) => s.done)

  return {
    today,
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

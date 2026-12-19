import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  applicantStages,
  applicantTags,
  type Applicant,
  type ApplicantStage,
  type ApplicantTag,
} from '../../../../../prototype/mockApplicants.ts'

interface ApplicantFormDialogProps {
  /** 처음 채워 둘 값. 등록이면 빈 값, 수정이면 그 지원자. */
  initial: Applicant
  mode: '등록' | '수정'
  onSave: (applicant: Applicant) => void
  onClose: () => void
}

/** 2026.12.01 ↔ 2026-12-01 (날짜 입력칸 형식) */
const toInputDate = (date: string) => date.replaceAll('.', '-')
const fromInputDate = (date: string) => date.replaceAll('-', '.')

/** 지원자 등록/수정 창. 브라우저 기본 dialog를 모달로 띄운다. */
function ApplicantFormDialog({ initial, mode, onSave, onClose }: ApplicantFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(initial)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave({ ...form, name: form.name.trim(), email: form.email.trim() })
  }

  return (
    // ESC로 닫아도 onClose가 불린다.
    <dialog id="recruit-applicant-form" ref={dialogRef} onClose={onClose} className="w-full max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <h4>지원자 {mode}</h4>

        <label className="flex flex-col gap-1">
          이름
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          이메일
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1">
          지원일
          <input
            type="date"
            required
            value={toInputDate(form.appliedDate)}
            onChange={(e) => setForm({ ...form, appliedDate: fromInputDate(e.target.value) })}
          />
        </label>
        <label className="flex flex-col gap-1">
          전형 단계
          <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as ApplicantStage })}>
            {applicantStages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          태그
          <select value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value as ApplicantTag })}>
            {applicantTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            취소
          </button>
          <button type="submit">{mode === '등록' ? '등록' : '저장'}</button>
        </div>
      </form>
    </dialog>
  )
}

export default ApplicantFormDialog

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  applicantTags,
  availableDates,
  type Applicant,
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
    onSave({
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      education: form.education.trim(),
      recentCompany: form.recentCompany.trim(),
      memo: form.memo.trim(),
      resumeUrl: form.resumeUrl.trim(),
    })
  }

  /** 숫자 입력칸 값 → 숫자. 비우면 null. */
  const toNumber = (value: string) => (value === '' ? null : Number(value))

  return (
    // ESC로 닫아도 onClose가 불린다. 항목 묶음은 상세 정보 창과 같은 순서로 둔다.
    <dialog id="recruit-applicant-form" ref={dialogRef} onClose={onClose} className="w-full max-w-2xl">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <h4>지원자 {mode}</h4>

        <FormSection id="recruit-applicant-form-basic" title="기본 정보">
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
            연락처
            <input
              type="tel"
              value={form.phone}
              placeholder="010-0000-0000"
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            최종 학력
            <input
              value={form.education}
              placeholder="예: 학사 · 컴퓨터공학"
              onChange={(e) => setForm({ ...form, education: e.target.value })}
            />
          </label>
        </FormSection>

        <FormSection id="recruit-applicant-form-career" title="경력">
          <label className="flex flex-col gap-1">
            총 경력 (년, 신입은 0)
            <input
              type="number"
              min={0}
              value={form.careerYears ?? ''}
              placeholder="예: 3"
              onChange={(e) => setForm({ ...form, careerYears: toNumber(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1">
            최근 직장
            <input
              value={form.recentCompany}
              placeholder="신입이면 비워 두세요"
              onChange={(e) => setForm({ ...form, recentCompany: e.target.value })}
            />
          </label>
        </FormSection>

        <FormSection id="recruit-applicant-form-application" title="지원 정보">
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
            입사 가능 시기
            <select value={form.availableDate} onChange={(e) => setForm({ ...form, availableDate: e.target.value })}>
              <option value="">선택 안 함</option>
              {availableDates.map((date) => (
                <option key={date} value={date}>
                  {date}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            희망 연봉 (만 원)
            <input
              type="number"
              min={0}
              step={100}
              value={form.desiredSalary ?? ''}
              placeholder="예: 4500"
              onChange={(e) => setForm({ ...form, desiredSalary: toNumber(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1">
            이력서 PDF 링크
            <input
              type="url"
              value={form.resumeUrl}
              placeholder="https://"
              onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })}
            />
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
        </FormSection>

        <FormSection id="recruit-applicant-form-memo" title="메모">
          <textarea
            rows={4}
            value={form.memo}
            placeholder="지원자에 대한 메모 (선택)"
            onChange={(e) => setForm({ ...form, memo: e.target.value })}
            className="col-span-2"
          />
        </FormSection>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            취소
          </button>
          <button type="submit">{mode === '등록' ? '등록' : '저장'}</button>
        </div>
      </form>
    </dialog>
  )
}

/** 입력 항목 묶음 하나. 소제목 아래에 입력칸을 두 칸씩 나란히 놓는다. */
function FormSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-2">
      <h5 className="border-b border-gray-200 pb-1 text-sm">{title}</h5>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </section>
  )
}

export default ApplicantFormDialog

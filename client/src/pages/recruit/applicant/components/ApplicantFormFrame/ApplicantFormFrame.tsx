import type { FormEvent, ReactNode } from 'react'
import type { ApplicantForm } from '../../../../../model/recruit/applicantForm.ts'
import type { AutofillField } from '../../../../../model/recruit/resumeAutofill.ts'
import type { ApplicantEditModel } from '../../hooks/useApplicantForm.ts'
import ApplicantDialog from '../ApplicantDialog.tsx'
import MarkNote from '../MarkNote.tsx'
import { markId } from '../markId.ts'
import ResumePicker from './components/ResumePicker.tsx'

interface Props {
  title: string
  submitLabel: string
  savingLabel: string
  discardTitle: string
  model: ApplicantEditModel
  /** 고치지 않은 값 때문에 저장이 막히지 않게 브라우저의 기본 입력 검사를 끈다. */
  noValidate?: boolean
  /** 시트의 값을 읽을 수 없어 비어 보이는 칸. */
  unreadable?: (keyof ApplicantForm)[]
  onClose: () => void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h5 className="border-b border-gray-200 pb-1">{title}</h5>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  )
}

const labelStyle = 'flex min-w-0 flex-col gap-1'

/** 지원자 정보 수정 창의 모양. 그리면 바로 열린다. 등록 창의 모양은 RegisterApplicant에 있다. */
function ApplicantFormFrame({
  title,
  submitLabel,
  savingLabel,
  discardTitle,
  model,
  noValidate,
  unreadable = [],
  onClose,
}: Props) {
  const {
    today,
    maxLengths,
    form,
    saving,
    error,
    ai,
    file,
    readBy,
    marks,
    reading,
    resumeNotice,
    retryAi,
    pickFile,
    removeFile,
    change,
    submit,
    requestClose,
  } = model

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit()
  }

  /** 입력 칸의 공통 속성. */
  const field = (name: keyof ApplicantForm) => ({
    value: form[name],
    onChange: (event: { target: { value: string } }) => change(name, event.target.value),
    disabled: saving,
  })

  /** PDF에서 채우는 칸의 속성. 바꾼 칸은 배경색을 다르게 한다. */
  const autofillField = (name: AutofillField, ...hints: string[]) => ({
    ...field(name),
    className: marks[name] ? 'bg-blue-50' : undefined,
    'aria-describedby': [...hints, marks[name] && markId(name)].filter(Boolean).join(' ') || undefined,
  })

  const markNote = (name: AutofillField) => <MarkNote name={name} mark={marks[name]} value={form[name]} readBy={readBy} />

  const unreadableHint = (name: keyof ApplicantForm) =>
    unreadable.includes(name) && (
      <small className="font-normal text-yellow-800">시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다</small>
    )

  return (
    <ApplicantDialog title={title} discardTitle={discardTitle} model={model} onClose={onClose} className="w-full max-w-2xl">
      <form onSubmit={handleSubmit} noValidate={noValidate} className="flex flex-col gap-5">
        <h4>{title}</h4>

        <ResumePicker
          ai={ai}
          file={file}
          notice={resumeNotice}
          disabled={saving}
          onRetry={retryAi}
          onPick={pickFile}
          onRemove={removeFile}
        />

        <Section title="기본 정보">
          <div className={labelStyle}>
            <label className={labelStyle}>
              이름 *
              <input required maxLength={maxLengths.name} {...autofillField('name')} />
            </label>
            {markNote('name')}
          </div>
          <div className={labelStyle}>
            <label className={labelStyle}>
              이메일 *
              {/* required를 쓰면 브라우저의 안내가 먼저 나온다 */}
              <input type="email" aria-required maxLength={maxLengths.email} {...autofillField('email')} />
            </label>
            {markNote('email')}
          </div>
          <label className={labelStyle}>
            전화번호 *
            <input type="tel" aria-required maxLength={maxLengths.phone} {...field('phone')} />
          </label>
        </Section>

        <Section title="경력">
          <div className={`${labelStyle} sm:col-span-2`}>
            <label className={labelStyle}>
              경력 요약
              <textarea
                rows={4}
                maxLength={maxLengths.career_summary}
                {...autofillField('career_summary', 'applicant-career-hint')}
              />
            </label>
            {markNote('career_summary')}
            <small id="applicant-career-hint">면접관에게도 보입니다. 연봉은 적지 마세요</small>
          </div>
        </Section>

        <Section title="지원 정보">
          <label className={labelStyle}>
            지원일 *
            <input type="date" required max={today} {...field('applied_on')} />
            {unreadableHint('applied_on')}
          </label>
          <div className={labelStyle}>
            <label htmlFor="applicant-desired-salary">희망 연봉</label>
            <span className="flex items-center gap-2">
              <input
                id="applicant-desired-salary"
                maxLength={maxLengths.desired_salary}
                {...autofillField('desired_salary', 'applicant-salary-hint')}
                className={`min-w-0 flex-1 ${marks.desired_salary ? 'bg-blue-50' : ''}`}
              />
              {/* 글에는 단위를 붙이지 않는다 */}
              {/^\d*$/.test(form.desired_salary.trim()) && (
                <span className="shrink-0 text-sm text-gray-500">만원</span>
              )}
            </span>
            <small id="applicant-salary-hint">숫자만 적으면 만원 단위입니다</small>
            {markNote('desired_salary')}
          </div>
          <label className={labelStyle}>
            이력서 링크
            <input placeholder="https://" maxLength={maxLengths.resume_link} {...field('resume_link')} />
            {unreadableHint('resume_link')}
          </label>
          <label className={labelStyle}>
            포트폴리오 링크
            <input placeholder="https://" maxLength={maxLengths.portfolio_link} {...field('portfolio_link')} />
            {unreadableHint('portfolio_link')}
          </label>
        </Section>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={requestClose}
            className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            취소
          </button>
          <button type="submit" disabled={saving || reading}>
            {saving ? savingLabel : submitLabel}
          </button>
        </div>
      </form>
    </ApplicantDialog>
  )
}

export default ApplicantFormFrame

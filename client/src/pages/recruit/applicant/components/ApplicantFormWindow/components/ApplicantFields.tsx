import type { ApplicantForm } from '../../../../../../model/recruit/applicantForm.ts'
import type { AutofillField, AutofillMark } from '../../../../../../model/recruit/resumeAutofill.ts'
import type { ApplicantFormModel } from '../../../hooks/useApplicantForm.ts'
import MarkNote from './MarkNote.tsx'
import { markId } from './markId.ts'
import SkillInput from './SkillInput.tsx'

const labelStyle = 'flex min-w-0 flex-col gap-1'
const rowStyle = 'grid gap-4 sm:grid-cols-2'
const markedStyle = 'border-blue-300 bg-blue-50'

interface Props {
  model: ApplicantFormModel
  /** 한 줄 메모 칸을 둔다. */
  hasMemo?: boolean
  /** 시트의 값을 읽을 수 없어 비어 보이는 칸. */
  unreadable: (keyof ApplicantForm)[]
}

/** 창의 입력 칸. */
function ApplicantFields({ model, hasMemo, unreadable }: Props) {
  const { today, maxLengths, form, saving, readBy, change } = model
  /** 전화번호와 스킬은 지금 AI가 읽지 않지만, 읽게 되면 같은 방식으로 파랗게 보인다. */
  const marks: Partial<Record<AutofillField | 'phone' | 'skills', AutofillMark>> = model.marks

  /** 입력 칸의 공통 속성. */
  const field = (name: keyof ApplicantForm) => ({
    value: form[name],
    onChange: (event: { target: { value: string } }) => change(name, event.target.value),
    disabled: saving,
  })

  /** PDF에서 채우는 칸의 속성. 채운 칸은 파랗다. */
  const autofillField = (name: AutofillField, ...hints: string[]) => ({
    ...field(name),
    className: marks[name] ? markedStyle : undefined,
    'aria-describedby': [...hints, marks[name] && markId(name)].filter(Boolean).join(' ') || undefined,
  })

  const markNote = (name: AutofillField) => (
    <MarkNote name={name} mark={marks[name]} value={form[name]} readBy={readBy} />
  )

  const unreadableHint = (name: keyof ApplicantForm) =>
    unreadable.includes(name) && (
      <small className="font-normal text-yellow-800">시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다</small>
    )

  return (
    <>
      <div className={rowStyle}>
        <div className={labelStyle}>
          <label className={labelStyle}>
            이름 *
            <input required maxLength={maxLengths.name} {...autofillField('name')} />
          </label>
          {markNote('name')}
        </div>
        <label className={labelStyle}>
          전화번호 *
          <input
            type="tel"
            aria-required
            placeholder="010-0000-0000"
            maxLength={maxLengths.phone}
            {...field('phone')}
            className={marks.phone ? markedStyle : undefined}
          />
        </label>
      </div>

      <div className={labelStyle}>
        <label className={labelStyle}>
          이메일 *{/* required를 쓰면 브라우저의 안내가 먼저 나온다 */}
          <input type="email" aria-required maxLength={maxLengths.email} {...autofillField('email')} />
        </label>
        {markNote('email')}
      </div>

      <SkillInput
        skills={model.skills}
        draft={model.skillDraft}
        disabled={saving}
        marked={!!marks.skills}
        onType={model.typeSkill}
        onCommit={model.commitSkill}
        onRemove={model.removeSkill}
      />

      <div className={labelStyle}>
        <label className={labelStyle}>
          경력 요약
          <textarea
            rows={3}
            maxLength={maxLengths.career_summary}
            {...autofillField('career_summary', 'applicant-career-hint')}
          />
        </label>
        {markNote('career_summary')}
        <small id="applicant-career-hint">면접관에게도 보입니다. 연봉은 적지 마세요</small>
      </div>

      <div className={rowStyle}>
        <label className={`${labelStyle} self-start`}>
          지원일 *
          <input type="date" required max={today} {...field('applied_on')} />
          {unreadableHint('applied_on')}
        </label>
        <div className={labelStyle}>
          <label className={labelStyle}>
            희망 연봉 (만원)
            <input maxLength={maxLengths.desired_salary} {...autofillField('desired_salary', 'applicant-salary-hint')} />
          </label>
          <small id="applicant-salary-hint">숫자만 적으면 만원 단위입니다</small>
          {markNote('desired_salary')}
        </div>
      </div>

      <div className={rowStyle}>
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
      </div>

      {hasMemo && (
        <label className={labelStyle}>
          한 줄 메모
          <input maxLength={maxLengths.memo} {...field('memo')} />
        </label>
      )}
    </>
  )
}

export default ApplicantFields

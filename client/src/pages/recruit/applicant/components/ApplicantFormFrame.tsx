import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import ConfirmDialog from '../../../../components/ConfirmDialog.tsx'
import type { ApplicantForm } from '../../../../model/recruit/applicantForm.ts'
import type { ApplicantFormModel } from '../hooks/useApplicantForm.ts'

interface Props {
  title: string
  submitLabel: string
  savingLabel: string
  discardTitle: string
  model: ApplicantFormModel
  /** 정보 수정 창에는 메모 칸이 없다. */
  withMemo?: boolean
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

/** 지원자 입력 창의 모양. 그리면 바로 열린다. */
function ApplicantFormFrame({
  title,
  submitLabel,
  savingLabel,
  discardTitle,
  model,
  withMemo,
  noValidate,
  unreadable = [],
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const {
    today,
    maxLengths,
    form,
    saving,
    error,
    confirming,
    done,
    isDone,
    change,
    submit,
    confirmDuplicate,
    requestClose,
    confirmDiscard,
    cancelConfirm,
  } = model

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  useEffect(() => {
    if (done) ref.current?.close()
  }, [done])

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

  const unreadableHint = (name: keyof ApplicantForm) =>
    unreadable.includes(name) && (
      <small className="font-normal text-yellow-800">시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다</small>
    )

  return (
    <>
      <dialog
        ref={ref}
        aria-label={title}
        onCancel={(event) => {
          event.preventDefault()
          requestClose()
        }}
        // Esc를 거듭 누르면 브라우저가 막기를 무시하고 닫으므로 다시 연다
        onClose={() => {
          if (isDone()) return onClose()
          ref.current?.showModal()
          requestClose()
        }}
        className="w-full max-w-2xl"
      >
        <form onSubmit={handleSubmit} noValidate={noValidate} className="flex flex-col gap-5">
          <h4>{title}</h4>

          <Section title="기본 정보">
            <label className={labelStyle}>
              이름 *
              <input required maxLength={maxLengths.name} {...field('name')} />
            </label>
            <label className={labelStyle}>
              이메일
              <input type="email" maxLength={maxLengths.email} {...field('email')} />
            </label>
          </Section>

          <Section title="경력">
            <div className={`${labelStyle} sm:col-span-2`}>
              <label className={labelStyle}>
                경력 요약
                <textarea
                  rows={4}
                  maxLength={maxLengths.career_summary}
                  aria-describedby="applicant-career-hint"
                  {...field('career_summary')}
                />
              </label>
              <small id="applicant-career-hint">면접관에게도 보입니다. 연봉은 적지 마세요</small>
            </div>
          </Section>

          <Section title="지원 정보">
            <label className={labelStyle}>
              지원일 *
              <input type="date" required max={today} {...field('applied_on')} />
              {unreadableHint('applied_on')}
            </label>
            <label className={labelStyle}>
              희망 연봉
              <span className="flex items-center gap-2">
                <input inputMode="numeric" className="min-w-0 flex-1" {...field('desired_salary')} />
                <span className="shrink-0 font-normal text-gray-500">만원</span>
              </span>
            </label>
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

          {withMemo && (
            <Section title="메모">
              <label className={`${labelStyle} sm:col-span-2`}>
                한 줄 메모
                <input maxLength={maxLengths.memo} {...field('memo')} />
              </label>
            </Section>
          )}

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
            <button type="submit" disabled={saving}>
              {saving ? savingLabel : submitLabel}
            </button>
          </div>
        </form>
      </dialog>

      {/* 입력 창 안에 넣으면 확인 창의 close가 입력 창에도 전해지므로 밖에 둔다 */}
      {confirming === 'duplicate' && (
        <ConfirmDialog
          title="같은 이름의 지원자"
          message={`이 공고에 ${form.name.trim()} 지원자가 이미 있습니다. 그래도 등록할까요?`}
          confirmLabel="등록하기"
          onConfirm={confirmDuplicate}
          onCancel={cancelConfirm}
        />
      )}
      {confirming === 'discard' && (
        <ConfirmDialog
          title={discardTitle}
          message="저장하지 않은 내용이 사라집니다"
          confirmLabel="닫기"
          onConfirm={confirmDiscard}
          onCancel={cancelConfirm}
        />
      )}
    </>
  )
}

export default ApplicantFormFrame

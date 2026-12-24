import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useStore } from 'zustand'
import ConfirmDialog from '../../admin/view/ConfirmDialog.tsx'
import type { NewApplicant } from '../model/applicantApi.ts'
import { koreanDate, MAX_LENGTHS, type ApplicantForm } from '../model/applicantForm.ts'
import { createApplicantFormStore } from '../viewmodel/applicantFormStore.ts'

interface Props {
  postingId: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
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

/** 지원자 등록 창. 그리면 바로 열린다. */
function ApplicantFormDialog({ postingId, names, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [today] = useState(() => koreanDate(new Date()))
  const [store] = useState(() => createApplicantFormStore({ postingId, names, today, save: onSave }))
  const form = useStore(store, (s) => s.form)
  const saving = useStore(store, (s) => s.saving)
  const error = useStore(store, (s) => s.error)
  const confirming = useStore(store, (s) => s.confirming)
  const done = useStore(store, (s) => s.done)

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
    void store.getState().submit()
  }

  /** 입력 칸의 공통 속성. */
  const field = (name: keyof ApplicantForm) => ({
    value: form[name],
    onChange: (event: { target: { value: string } }) => store.getState().change(name, event.target.value),
    disabled: saving,
  })

  return (
    <>
      <dialog
        ref={ref}
        aria-label="지원자 등록"
        onCancel={(event) => {
          event.preventDefault()
          store.getState().requestClose()
        }}
        // Esc를 거듭 누르면 브라우저가 막기를 무시하고 닫으므로 다시 연다
        onClose={() => {
          if (store.getState().done) return onClose()
          ref.current?.showModal()
          store.getState().requestClose()
        }}
        className="w-full max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <h4>지원자 등록</h4>

          <Section title="기본 정보">
            <label className={labelStyle}>
              이름 *
              <input required maxLength={MAX_LENGTHS.name} {...field('name')} />
            </label>
            <label className={labelStyle}>
              이메일
              <input type="email" maxLength={MAX_LENGTHS.email} {...field('email')} />
            </label>
          </Section>

          <Section title="경력">
            <div className={`${labelStyle} sm:col-span-2`}>
              <label className={labelStyle}>
                경력 요약
                <textarea
                  rows={4}
                  maxLength={MAX_LENGTHS.career_summary}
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
              <input placeholder="https://" maxLength={MAX_LENGTHS.resume_link} {...field('resume_link')} />
            </label>
            <label className={labelStyle}>
              포트폴리오 링크
              <input placeholder="https://" maxLength={MAX_LENGTHS.portfolio_link} {...field('portfolio_link')} />
            </label>
          </Section>

          <Section title="메모">
            <label className={`${labelStyle} sm:col-span-2`}>
              한 줄 메모
              <input maxLength={MAX_LENGTHS.memo} {...field('memo')} />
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
              onClick={() => store.getState().requestClose()}
              className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button type="submit" disabled={saving}>
              {saving ? '등록하는 중...' : '등록'}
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
          onConfirm={() => void store.getState().confirmDuplicate()}
          onCancel={() => store.getState().cancelConfirm()}
        />
      )}
      {confirming === 'discard' && (
        <ConfirmDialog
          title="등록 취소"
          message="저장하지 않은 내용이 사라집니다"
          confirmLabel="닫기"
          onConfirm={() => store.getState().confirmDiscard()}
          onCancel={() => store.getState().cancelConfirm()}
        />
      )}
    </>
  )
}

export default ApplicantFormDialog

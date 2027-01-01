import type { FormEvent } from 'react'
import type { ApplicantForm } from '../../../../../../model/recruit/applicantForm.ts'
import type { AutofillField, AutofillMark } from '../../../../../../model/recruit/resumeAutofill.ts'
import type { RegisterFormModel } from '../../../hooks/useApplicantForm.ts'
import ApplicantDialog from '../../ApplicantDialog.tsx'
import MarkNote from '../../MarkNote.tsx'
import { markId } from '../../markId.ts'
import { useResumeFocus } from '../hooks/useResumeFocus.ts'
import { useWideDialog } from '../hooks/useWideDialog.ts'
import PdfPreview from './PdfPreview.tsx'
import ResumeDropBox from './ResumeDropBox.tsx'
import ResumeFileBar, { ResumeFileHeader, ResumeFileStatus } from './ResumeFileBar.tsx'
import SkillInput from './SkillInput.tsx'

interface Props {
  postingTitle: string
  model: RegisterFormModel
  onClose: () => void
}

const labelStyle = 'flex min-w-0 flex-col gap-1'
const rowStyle = 'grid gap-4 sm:grid-cols-2'
const markedStyle = 'border-blue-300 bg-blue-50'

/** 지원자 등록 창의 모양. 그리면 바로 열린다. */
function RegisterFormFrame({ postingTitle, model, onClose }: Props) {
  const { today, maxLengths, form, saving, error, ai, file, readBy, reading, change, submit, requestClose } = model
  const wideScreen = useWideDialog()
  // 고른 파일이 PDF로 확인된 뒤에만 넓힌다. 좁은 화면에서는 그리지 않는다
  const preview = wideScreen ? model.previewFile : null
  const wide = preview !== null && file !== null
  const formRef = useResumeFocus(file !== null, model.previewFile, wideScreen)
  const resume = file && {
    ai,
    file,
    previewFile: model.previewFile,
    notes: model.resumeNotes,
    disabled: saving,
    onRetry: model.retryAi,
    onPick: model.pickFile,
    onRemove: model.removeFile,
  }
  const errorMessage = error && (
    <p role="alert" className="text-sm text-red-700">
      {error}
    </p>
  )
  /** 전화번호와 스킬은 지금 AI가 읽지 않지만, 읽게 되면 같은 방식으로 파랗게 보인다. */
  const marks: Partial<Record<AutofillField | 'phone' | 'skills', AutofillMark>> = model.marks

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

  /** PDF에서 채우는 칸의 속성. 채운 칸은 파랗다. */
  const autofillField = (name: AutofillField, ...hints: string[]) => ({
    ...field(name),
    className: marks[name] ? markedStyle : undefined,
    'aria-describedby': [...hints, marks[name] && markId(name)].filter(Boolean).join(' ') || undefined,
  })

  const markNote = (name: AutofillField) => (
    <MarkNote name={name} mark={marks[name]} value={form[name]} readBy={readBy} quiet />
  )

  return (
    <ApplicantDialog
      title="지원자 등록"
      discardTitle="등록 취소"
      model={model}
      onClose={onClose}
      className={wide ? 'h-[90vh] w-[calc(100%-3rem)] max-w-5xl overflow-hidden p-0' : 'w-full max-w-xl p-0'}
    >
      <form ref={formRef} onSubmit={handleSubmit} className={wide ? 'flex h-full flex-col' : 'flex flex-col'}>
        <header className="border-b border-gray-200 py-4 pr-14 pl-6">
          <h4>지원자 등록</h4>
          <p className="text-sm break-words text-gray-500">{postingTitle}</p>
        </header>

        {/* 화면 너비가 바뀌어도 칸을 새로 만들지 않게, 오른쪽 칸은 같은 자리에 둔다 */}
        <div className={wide ? 'grid min-h-0 flex-1 grid-cols-[minmax(0,5fr)_minmax(0,6fr)] grid-rows-1' : undefined}>
          {wide && resume && (
            <section aria-label="이력서" className="flex min-h-0 flex-col gap-3 bg-gray-100 p-4 text-sm">
              <ResumeFileHeader {...resume} />
              <PdfPreview file={preview} />
            </section>
          )}
          <div className={`flex flex-col gap-4 px-6 py-5 ${wide ? 'min-h-0 overflow-y-auto' : ''}`}>
            {/* PDF가 아니거나 너무 큰 파일은 고르기 전의 모양에서 알린다 */}
            {wide && resume ? (
              <div className="flex flex-col gap-2 text-sm">
                <ResumeFileStatus {...resume} />
              </div>
            ) : resume && !file.rejected ? (
              <ResumeFileBar {...resume} />
            ) : (
              <ResumeDropBox
                ai={ai}
                error={model.dropError ?? file?.error ?? null}
                disabled={saving}
                onRetry={model.retryAi}
                onPick={model.pickFile}
                onDrop={model.dropFiles}
              />
            )}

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
              </label>
              <label className={labelStyle}>
                포트폴리오 링크
                <input placeholder="https://" maxLength={maxLengths.portfolio_link} {...field('portfolio_link')} />
              </label>
            </div>

            <label className={labelStyle}>
              한 줄 메모
              <input maxLength={maxLengths.memo} {...field('memo')} />
            </label>

            {!wide && errorMessage}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-6 py-4">
          {/* 넓은 창은 오른쪽 칸만 스크롤하므로 버튼 옆에 두어 늘 보이게 한다 */}
          {wide && <div className="mr-auto min-w-0">{errorMessage}</div>}
          <button
            type="button"
            disabled={saving}
            onClick={requestClose}
            className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            취소
          </button>
          <button type="submit" disabled={saving || reading}>
            {saving ? '등록하는 중...' : '등록'}
          </button>
        </div>
      </form>

      {/* 창을 열 때 키보드가 먼저 가지 않게 뒤에 둔다 */}
      <button
        type="button"
        disabled={saving}
        aria-label="닫기"
        onClick={requestClose}
        className="absolute top-4 right-4 bg-transparent px-2 py-1 text-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
      >
        ✕
      </button>
    </ApplicantDialog>
  )
}

export default RegisterFormFrame

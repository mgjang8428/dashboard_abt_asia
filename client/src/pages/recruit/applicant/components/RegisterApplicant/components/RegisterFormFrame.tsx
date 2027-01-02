import type { FormEvent } from 'react'
import type { RegisterFormModel } from '../../../hooks/useApplicantForm.ts'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import ApplicantDialog from '../../ApplicantDialog.tsx'
import { useResumeFocus } from '../hooks/useResumeFocus.ts'
import PdfPreview from './PdfPreview.tsx'
import RegisterFields from './RegisterFields.tsx'
import ResumeDropBox from './ResumeDropBox.tsx'
import ResumeFileHeader from './ResumeFileHeader.tsx'
import ResumeFileStatus from './ResumeFileStatus.tsx'

/** 이력서를 옆에 둘 수 있는 화면. Tailwind의 lg와 같다. */
const TWO_COLUMNS = '(min-width: 1024px)'

interface Props {
  postingTitle: string
  model: RegisterFormModel
  onClose: () => void
}

/** 지원자 등록 창의 모양. 그리면 바로 열린다. */
function RegisterFormFrame({ postingTitle, model, onClose }: Props) {
  const { saving, error, ai, file, reading, submit, requestClose } = model
  const wideScreen = useMediaQuery(TWO_COLUMNS)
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

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit()
  }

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
            {resume && !file.rejected ? (
              // 넓은 창의 파일 이름과 버튼은 왼쪽 칸에 있다
              <section aria-label={wide ? undefined : '이력서'} className="flex flex-col gap-2 text-sm">
                {!wide && <ResumeFileHeader {...resume} />}
                <ResumeFileStatus {...resume} />
              </section>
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

            <RegisterFields model={model} />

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

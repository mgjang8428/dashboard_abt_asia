import type { ResumeFileState } from '../../../../../../store/recruit/applicantFormStore.ts'

interface Props {
  /** 고른 파일. */
  file: ResumeFileState | null
  /** 다 읽은 뒤의 안내. */
  notice: string | null
  /** 저장하는 동안에는 고르거나 뺄 수 없다. */
  disabled: boolean
  onPick: (file: File) => void
  onRemove: () => void
}

const secondaryButton = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'

/** 이력서를 골라 Gemini로 읽는 영역. */
function ResumePicker({ file, notice, disabled, onPick, onRemove }: Props) {
  return (
    <section
      aria-labelledby="applicant-resume-title"
      className="flex flex-col gap-3 rounded-md border border-gray-200 bg-gray-50 p-3"
    >
      <div className="flex flex-col gap-1 text-sm">
        <h5 id="applicant-resume-title">Gemini로 지원자 정보 입력</h5>
        <p>PDF 파일 형식만 가능합니다.</p>
        <p>AI는 실수할 수 있습니다. 데이터를 검토 후 저장해주세요.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-20 shrink-0 font-medium text-gray-900">이력서</span>
        {/* 기본 파일 입력은 고른 이름을 따로 보여주므로 숨기고 버튼 모양의 이름표를 쓴다 */}
        <label
          className={`shrink-0 cursor-pointer rounded-md px-4 py-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-blue-600 ${secondaryButton}`}
        >
          파일 선택
          <input
            type="file"
            accept=".pdf,application/pdf"
            aria-label="이력서 파일 선택"
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              const picked = event.target.files?.[0]
              // 같은 파일을 다시 골라도 읽게 비운다
              event.target.value = ''
              if (picked) onPick(picked)
            }}
          />
        </label>
        {file && <span className="min-w-0 break-all">{file.name}</span>}
        <span role="status" className="text-gray-500">
          {file?.status === 'reading' && 'Gemini가 읽는 중...'}
          {file?.status === 'done' && 'Gemini가 읽음'}
        </span>
        {file && (
          <button
            type="button"
            disabled={disabled}
            aria-label={file.status === 'reading' ? '이력서 읽기 취소' : '이력서 빼기'}
            onClick={onRemove}
            title={file.status === 'reading' ? undefined : '빼기'}
            className={
              file.status === 'reading'
                ? secondaryButton
                : 'bg-transparent px-2 py-1 text-base text-gray-500 hover:bg-gray-200 hover:text-gray-900'
            }
          >
            {file.status === 'reading' ? '취소' : '✕'}
          </button>
        )}
        {file?.error && (
          <p role="alert" className="basis-full text-red-700">
            {file.error}
          </p>
        )}
      </div>

      <p role="status" className="text-sm text-gray-900">
        {notice}
      </p>
    </section>
  )
}

export default ResumePicker

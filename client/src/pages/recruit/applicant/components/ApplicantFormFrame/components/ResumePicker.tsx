import type { ResumeSource } from '../../../../../../model/recruit/resumeAutofill.ts'
import type { ResumeFileState } from '../../../../../../store/recruit/applicantFormStore.ts'

interface Props {
  /** 고른 파일. */
  files: Partial<Record<ResumeSource, ResumeFileState>>
  /** 다 읽은 뒤의 안내. */
  notice: string | null
  /** 저장하는 동안에는 고르거나 뺄 수 없다. */
  disabled: boolean
  onPick: (source: ResumeSource, file: File) => void
  onRemove: (source: ResumeSource) => void
}

const SOURCES: { source: ResumeSource; label: string }[] = [
  { source: 'resume', label: '이력서' },
  { source: 'portfolio', label: '포트폴리오' },
]

const secondaryButton = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'

/** 이력서와 포트폴리오를 골라 Gemini로 읽는 영역. */
function ResumePicker({ files, notice, disabled, onPick, onRemove }: Props) {
  return (
    <section
      aria-labelledby="applicant-resume-title"
      className="flex flex-col gap-3 rounded-md border border-gray-200 bg-gray-50 p-3"
    >
      <div className="flex flex-col gap-1 text-sm">
        <h5 id="applicant-resume-title">Gemini로 파일에서 채우기</h5>
        <p className="font-semibold text-yellow-800">시험 중입니다. 실제 지원자의 파일을 고르지 마세요</p>
        <p>고른 PDF는 Google Gemini로 보내 읽고, 이 앱에는 저장하지 않습니다</p>
        <p>PDF를 추가하면 지금 입력된 내용이 PDF 기준으로 변경됩니다</p>
      </div>

      {SOURCES.map(({ source, label }) => {
        const file = files[source]
        return (
          <div key={source} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-20 shrink-0 font-medium text-gray-900">{label}</span>
            {/* 기본 파일 입력은 고른 이름을 따로 보여주므로 숨기고 버튼 모양의 이름표를 쓴다 */}
            <label
              className={`shrink-0 cursor-pointer rounded-md px-4 py-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-blue-600 ${secondaryButton}`}
            >
              파일 선택
              <input
                type="file"
                accept=".pdf,application/pdf"
                aria-label={`${label} 파일 선택`}
                className="sr-only"
                disabled={disabled}
                onChange={(event) => {
                  const picked = event.target.files?.[0]
                  // 같은 파일을 다시 골라도 읽게 비운다
                  event.target.value = ''
                  if (picked) onPick(source, picked)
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
                aria-label={`${label} ${file.status === 'reading' ? '읽기 취소' : '빼기'}`}
                onClick={() => onRemove(source)}
                className={secondaryButton}
              >
                {file.status === 'reading' ? '취소' : '빼기'}
              </button>
            )}
            {file?.error && (
              <p role="alert" className="basis-full text-red-700">
                {file.error}
              </p>
            )}
          </div>
        )
      })}

      <p role="status" className="text-sm text-gray-900">
        {notice}
      </p>
    </section>
  )
}

export default ResumePicker

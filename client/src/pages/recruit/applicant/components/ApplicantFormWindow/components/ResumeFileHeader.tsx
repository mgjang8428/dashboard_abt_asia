import type { FormAi, ResumeFileState } from '../../../../../../store/recruit/applicantFormStore.ts'
import ResumeFileButton from './ResumeFileButton.tsx'
import ResumeOpenButton from './ResumeOpenButton.tsx'

interface Props {
  ai: FormAi
  /** 고른 파일. */
  file: ResumeFileState
  /** PDF로 확인한 파일. 있으면 새 탭에서 열 수 있다. */
  previewFile: File | null
  disabled: boolean
  onPick: (file: File) => void
  onRemove: () => void
}

/** 파일 이름, 크게 보기, 파일 바꾸기, 빼기. */
function ResumeFileHeader({ ai, file, previewFile, disabled, onPick, onRemove }: Props) {
  const reading = file.status === 'reading'

  return (
    <div className="flex items-center gap-2">
      <span className="min-w-0 flex-1 font-semibold break-all text-gray-900">{file.name}</span>
      {previewFile && <ResumeOpenButton file={previewFile} />}
      <ResumeFileButton
        text="파일 바꾸기"
        label="이력서 파일 바꾸기"
        disabled={disabled || ai.status !== 'on'}
        onPick={onPick}
        className="px-2 py-1 font-semibold text-blue-600 hover:bg-blue-50"
      />
      {!reading && (
        <button
          type="button"
          disabled={disabled}
          aria-label="이력서 빼기"
          title="빼기"
          onClick={onRemove}
          className="bg-transparent px-2 py-1 text-base text-gray-500 hover:bg-gray-200 hover:text-gray-900"
        >
          ✕
        </button>
      )}
    </div>
  )
}

export default ResumeFileHeader

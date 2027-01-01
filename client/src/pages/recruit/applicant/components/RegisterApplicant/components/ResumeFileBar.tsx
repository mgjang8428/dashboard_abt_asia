import { AI_NAMES, AI_OFF } from '../../../../../../model/aiProvider.ts'
import type { FormAi, ResumeFileState } from '../../../../../../store/recruit/applicantFormStore.ts'
import ResumeFileButton from './ResumeFileButton.tsx'
import ResumeOpenButton from './ResumeOpenButton.tsx'

interface Props {
  ai: FormAi
  /** 고른 파일. */
  file: ResumeFileState
  /** PDF로 확인한 파일. 있으면 새 탭에서 열 수 있다. */
  previewFile: File | null
  /** 못 찾은 칸을 알리는 글. */
  notes: string[]
  disabled: boolean
  onRetry: () => void
  onPick: (file: File) => void
  onRemove: () => void
}

const secondaryButton = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'

/** 좁은 창에서 이력서를 고른 뒤의 파일 이름, 바꾸기, 빼기와 읽기 상태. */
function ResumeFileBar(props: Props) {
  return (
    <section aria-label="이력서" className="flex flex-col gap-2 text-sm">
      <ResumeFileHeader {...props} />
      <ResumeFileStatus {...props} />
    </section>
  )
}

/** 파일 이름, 크게 보기, 파일 바꾸기, 빼기. */
export function ResumeFileHeader({
  ai,
  file,
  previewFile,
  disabled,
  onPick,
  onRemove,
}: Pick<Props, 'ai' | 'file' | 'previewFile' | 'disabled' | 'onPick' | 'onRemove'>) {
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

/** 읽기 상태와 안내. */
export function ResumeFileStatus({
  ai,
  file,
  notes,
  disabled,
  onRetry,
  onRemove,
}: Omit<Props, 'onPick' | 'previewFile'>) {
  const reading = file.status === 'reading'

  return (
    <>
      {/* 바뀐 문구를 읽어 주도록 영역은 항상 둔다 */}
      <div role="status" className="flex flex-col gap-1">
        {reading && <p className="text-gray-500">{AI_NAMES[file.provider]}가 읽는 중...</p>}
        {file.status === 'done' && (
          <p className="font-medium text-blue-700">
            파란 칸은 {AI_NAMES[file.provider]}가 이력서에서 읽은 값이에요. 맞는지 확인해 주세요.
          </p>
        )}
        {notes.map((note) => (
          <p key={note} className="text-gray-900">
            {note}
          </p>
        ))}
        {ai.status === 'off' && <p>{AI_OFF}</p>}
        {ai.status === 'checking' && <p className="text-gray-500">사용하는 AI를 확인하는 중...</p>}
      </div>

      {reading && (
        <button
          type="button"
          disabled={disabled}
          aria-label="이력서 읽기 취소"
          onClick={onRemove}
          className={`self-start ${secondaryButton}`}
        >
          읽기 취소
        </button>
      )}
      {/* AI가 꺼진 안내와 같은 문구는 위에서 한 번만 보인다 */}
      {file.error && file.error !== AI_OFF && (
        <p role="alert" className="text-red-700">
          {file.error}
        </p>
      )}
      {ai.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-red-700">
            사용하는 AI를 확인하지 못했습니다
          </p>
          <button type="button" onClick={onRetry} className={secondaryButton}>
            다시 시도
          </button>
        </div>
      )}
    </>
  )
}

export default ResumeFileBar

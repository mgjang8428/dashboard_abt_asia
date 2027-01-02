import { AI_NAMES, AI_OFF } from '../../../../../../model/aiProvider.ts'
import type { FormAi, ResumeFileState } from '../../../../../../store/recruit/applicantFormStore.ts'
import AiRetry from './AiRetry.tsx'

interface Props {
  ai: FormAi
  /** 고른 파일. */
  file: ResumeFileState
  /** 못 찾은 칸을 알리는 글. */
  notes: string[]
  disabled: boolean
  onRetry: () => void
  onRemove: () => void
}

/** 읽기 상태와 안내. */
function ResumeFileStatus({ ai, file, notes, disabled, onRetry, onRemove }: Props) {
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
          className="self-start border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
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
      {ai.status === 'failed' && <AiRetry onRetry={onRetry} />}
    </>
  )
}

export default ResumeFileStatus

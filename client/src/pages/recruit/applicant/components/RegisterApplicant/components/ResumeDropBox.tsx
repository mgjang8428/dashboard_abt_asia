import type { DragEvent } from 'react'
import { AI_NAMES, AI_OFF } from '../../../../../../model/aiProvider.ts'
import type { FormAi } from '../../../../../../store/recruit/applicantFormStore.ts'
import ResumeFileButton from './ResumeFileButton.tsx'

interface Props {
  /** 지금 AI. 켜짐이 아니면 파일을 고르거나 놓을 수 없다. */
  ai: FormAi
  /** 받지 못한 이유. */
  error: string | null
  disabled: boolean
  onRetry: () => void
  onPick: (file: File) => void
  onDrop: (files: File[]) => void
}

/** 이력서를 고르거나 끌어다 놓는 점선 상자. */
function ResumeDropBox({ ai, error, disabled, onRetry, onPick, onDrop }: Props) {
  const off = ai.status === 'off'
  const ready = ai.status === 'on' && !disabled

  function handleDragOver(event: DragEvent) {
    if (!ready || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    onDrop([...event.dataTransfer.files])
  }

  return (
    <section
      aria-label="이력서"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="flex flex-col gap-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/40 p-4 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
          {!off && <p className="font-semibold text-gray-900">이력서 PDF를 여기에 끌어다 놓으세요</p>}
          {ai.status === 'on' && (
            <p className="text-gray-500">
              {AI_NAMES[ai.provider]}가 읽고 이름, 이메일, 경력 요약, 희망 연봉을 채워요. 이력서가 없으면 바로 입력하세요
            </p>
          )}
          {/* 바뀐 문구를 읽어 주도록 영역은 항상 둔다 */}
          <div role="status">
            {off && <p>{AI_OFF}</p>}
            {ai.status === 'checking' && <p className="text-gray-500">사용하는 AI를 확인하는 중...</p>}
          </div>
        </div>
        {!off && (
          <ResumeFileButton
            text="파일 선택"
            label="이력서 파일 선택"
            disabled={!ready}
            onPick={onPick}
            className="border border-blue-600 bg-white px-4 py-2 text-blue-600 hover:bg-blue-50"
          />
        )}
      </div>

      {ai.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-red-700">
            사용하는 AI를 확인하지 못했습니다
          </p>
          <button type="button" onClick={onRetry} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            다시 시도
          </button>
        </div>
      )}

      {error && error !== AI_OFF && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}

export default ResumeDropBox

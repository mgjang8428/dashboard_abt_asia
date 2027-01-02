import { useEffect, useRef } from 'react'
import { useHtmlCopy } from '../hooks/useHtmlCopy.ts'
import CopyNotice from './CopyNotice.tsx'

interface Props {
  /** 입력 칸의 HTML. */
  draft: string
  onShowLatest: () => void
  onKeep: () => void
}

/** 다른 관리자가 먼저 저장했을 때의 창. Esc를 누르면 고친 내용이 남은 채 수정 화면으로 돌아간다. */
function ConflictDialog({ draft, onShowLatest, onKeep }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { status, copy } = useHtmlCopy()

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={(event) => (event.currentTarget.returnValue === 'latest' ? onShowLatest() : onKeep())}
      className="w-full max-w-md"
    >
      <h4>다른 관리자가 먼저 수정했어요</h4>
      <p className="mt-2 text-sm">내가 고친 내용을 복사해 두고, 최신 내용을 불러와 주세요.</p>
      <div className="mt-4 flex flex-col gap-2">
        <CopyNotice status={status} text={draft} />
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => copy(draft)}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          내 HTML 복사
        </button>
        <button type="button" onClick={() => ref.current?.close('latest')}>
          최신 내용 보기
        </button>
      </div>
    </dialog>
  )
}

export default ConflictDialog

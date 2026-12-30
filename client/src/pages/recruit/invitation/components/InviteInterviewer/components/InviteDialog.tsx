import { useEffect, useId, useRef } from 'react'
import { useInvite } from '../hooks/useInvite.ts'
import EmailField from './EmailField.tsx'
import InterviewerList from './InterviewerList.tsx'
import NoticeBox from './NoticeBox.tsx'

/** 면접관을 이메일로 초대하고, 초대된 사람을 보고, 취소하는 창. 그리면 바로 열린다. */
function InviteDialog({ postingId, onClose }: { postingId: string; onClose: () => void }) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const invite = useInvite(postingId)
  const { title, rows, saving, pressEscape, notice, error, asking, cancelError, activate, ask, keep, cancel } = invite

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal()
    }
    inputRef.current?.focus()
  }, [])

  /** 누른 버튼이 막히거나 사라져도 키보드로 이어서 쓸 수 있게 입력 칸으로 옮긴다. */
  function focusInputThen(action: () => void) {
    inputRef.current?.focus()
    action()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      // Esc의 기본 동작을 막으면 창의 cancel 이벤트가 생기지 않는다. 누르고 있을 때 창까지 닫히지 않게 한다
      onKeyDown={(event) => {
        if (event.key === 'Escape' && (event.repeat || pressEscape())) event.preventDefault()
      }}
      className="w-full max-w-md"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 id={titleId} className="font-bold">
              면접관 초대
            </h4>
            <p className="text-sm break-words text-gray-500">{title}</p>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => dialogRef.current?.close()}
            className="shrink-0 bg-transparent px-2 py-1 text-gray-500 hover:bg-gray-100"
          >
            ✕
          </button>
        </div>

        <EmailField invite={invite} inputRef={inputRef} focusInputThen={focusInputThen} />

        {saving && <p className="text-sm text-gray-500">저장하는 중...</p>}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {notice && <NoticeBox notice={notice} saving={saving} onActivate={() => focusInputThen(activate)} />}

        <InterviewerList
          rows={rows}
          asking={asking}
          saving={saving}
          cancelError={cancelError}
          onAsk={ask}
          onKeep={keep}
          onCancel={() => focusInputThen(cancel)}
        />
      </div>
    </dialog>
  )
}

export default InviteDialog

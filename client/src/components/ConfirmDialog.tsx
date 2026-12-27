import { useEffect, useRef } from 'react'

interface Props {
  title: string
  message: string
  confirmLabel: string
  /** 경고 표시와 빨간 확인 버튼을 쓴다. */
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** 한 번 더 확인하는 창. 그리면 바로 열리고, Esc를 누르면 취소한다. */
function ConfirmDialog({ title, message, confirmLabel, danger, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  // 버튼과 Esc 모두 창을 닫은 뒤 처리해, 포커스가 원래 자리로 돌아가게 한다
  return (
    <dialog
      ref={ref}
      onClose={(event) => (event.currentTarget.returnValue === 'confirm' ? onConfirm() : onCancel())}
      className="w-full max-w-sm"
    >
      <h4>
        {danger && (
          <>
            <span aria-hidden="true" className="mr-2 text-red-700">
              ⚠
            </span>
            <span className="sr-only">경고: </span>
          </>
        )}
        {title}
      </h4>
      <p className="mt-2 text-sm break-words">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        {/* 창이 열리면 첫 버튼인 취소에 포커스가 간다 */}
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          취소
        </button>
        <button
          type="button"
          onClick={() => ref.current?.close('confirm')}
          className={danger ? 'bg-red-700 hover:bg-red-800 focus-visible:outline-red-700' : undefined}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog

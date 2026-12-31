import { useEffect, useRef } from 'react'

/** 고친 내용을 두고 닫을지 묻는 창. 그리면 바로 열리고, Esc를 누르면 계속 수정한다. */
function UnsavedDialog({ onClose, onKeep }: { onClose: () => void; onKeep: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
    // Enter를 눌러도 내용을 잃지 않게 한다
    keepRef.current?.focus()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={(event) => (event.currentTarget.returnValue === 'discard' ? onClose() : onKeep())}
      className="w-full max-w-sm"
    >
      <h4>저장하지 않고 닫을까요?</h4>
      <p className="mt-2 text-sm">고친 내용이 사라져요.</p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => ref.current?.close('discard')}
          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        >
          닫기
        </button>
        <button ref={keepRef} type="button" onClick={() => ref.current?.close()}>
          계속 수정
        </button>
      </div>
    </dialog>
  )
}

export default UnsavedDialog

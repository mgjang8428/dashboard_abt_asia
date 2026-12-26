import { useEffect, useRef, type FormEvent } from 'react'
import { useSyncReset } from '../viewmodel/useSyncReset.ts'

interface Props {
  onConfirm: () => void
  onCancel: () => void
}

const notices = [
  '되돌릴 수 없습니다.',
  '다른 관리자도 직원이면 지워집니다.',
  '지워진 사람은 바로 앱을 쓸 수 없습니다.',
  '다시 동기화하면 계정은 차단, 일반이고 예전 상태와 권한은 돌아오지 않습니다.',
]

/** 동기화 초기화의 경고 창. 그리면 바로 열리고, 정해진 말을 입력해야 실행할 수 있다. Esc를 누르면 취소한다. */
function SyncResetDialog({ onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { input, setInput, confirmWord, confirmed, invitationNotice } = useSyncReset()

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  // 입력 칸에서 Enter를 눌러도 여기로 온다
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (confirmed) ref.current?.close('confirm')
  }

  // 버튼과 Esc 모두 창을 닫은 뒤 처리해, 포커스가 원래 자리로 돌아가게 한다
  return (
    <dialog
      ref={ref}
      aria-labelledby="sync-reset-dialog-title"
      onClose={(event) => (event.currentTarget.returnValue === 'confirm' ? onConfirm() : onCancel())}
      className="w-full max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <h4 id="sync-reset-dialog-title">
          <span aria-hidden="true" className="mr-2 text-red-700">
            ⚠
          </span>
          <span className="sr-only">경고: </span>
          동기화 초기화
        </h4>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {notices.map((notice) => (
            <li key={notice}>{notice}</li>
          ))}
          <li>
            {/* 가져온 뒤 바뀐 문구를 화면 읽기 프로그램에 알린다 */}
            <span role="status">{invitationNotice}</span>
          </li>
        </ul>
        <label className="flex flex-col gap-1">
          실행하려면 '{confirmWord}'를 입력해 주세요
          <input autoComplete="off" value={input} onChange={(event) => setInput(event.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={!confirmed}
            className="bg-red-700 hover:bg-red-800 focus-visible:outline-red-700"
          >
            초기화 실행
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default SyncResetDialog

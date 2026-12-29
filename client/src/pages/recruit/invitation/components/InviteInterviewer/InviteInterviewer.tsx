import { useRef } from 'react'
import { useDisclosure } from '../../../hooks/useDisclosure.ts'
import InviteDialog from './components/InviteDialog.tsx'

/** 면접관 초대 버튼과 창. 보드를 다시 불러오면 함께 사라진다. */
function InviteInterviewer({ postingId }: { postingId: string }) {
  const { isOpen, open, close } = useDisclosure()
  const buttonRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="border border-blue-600 bg-white text-blue-600 hover:bg-blue-50"
      >
        + 면접관 초대
      </button>
      {isOpen && (
        <InviteDialog
          postingId={postingId}
          onClose={() => {
            close()
            buttonRef.current?.focus()
          }}
        />
      )}
    </>
  )
}

export default InviteInterviewer

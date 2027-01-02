import { useDisclosure } from '../../../hooks/useDisclosure.ts'
import RegisterApplicantDialog from './components/RegisterApplicantDialog.tsx'
import { useRegisterApplicant } from './hooks/useRegisterApplicant.ts'

/** 지원자 등록 버튼과 창. 보드를 다시 불러오면 함께 사라진다. */
function RegisterApplicant({ postingId, postingTitle }: { postingId: string; postingTitle: string }) {
  const { isOpen, open, close } = useDisclosure()
  const { names, onSave } = useRegisterApplicant()

  return (
    <>
      <button type="button" onClick={open}>
        + 지원자 등록
      </button>
      {isOpen && (
        <RegisterApplicantDialog
          postingId={postingId}
          postingTitle={postingTitle}
          names={names}
          onSave={onSave}
          onClose={close}
        />
      )}
    </>
  )
}

export default RegisterApplicant

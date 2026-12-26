import type { NewApplicant } from '../model/applicantApi.ts'
import { useDisclosure } from '../viewmodel/useDisclosure.ts'
import ApplicantFormDialog from './ApplicantFormDialog.tsx'

interface Props {
  postingId: string
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
}

/** 지원자 등록 버튼과 창. 보드를 다시 불러오면 함께 사라진다. */
function RegisterApplicant({ postingId, names, onSave }: Props) {
  const { isOpen, open, close } = useDisclosure()

  return (
    <>
      <button type="button" onClick={open} className="ml-auto">
        + 지원자 등록
      </button>
      {isOpen && (
        <ApplicantFormDialog postingId={postingId} names={names} onSave={onSave} onClose={close} />
      )}
    </>
  )
}

export default RegisterApplicant

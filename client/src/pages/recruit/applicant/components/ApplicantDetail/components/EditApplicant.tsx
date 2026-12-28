import type { ApplicantProfile } from '../../../../../../model/recruit/applicantApi.ts'
import type { Applicant } from '../../../../../../model/recruit/postingApi.ts'
import { useDisclosure } from '../../../../hooks/useDisclosure.ts'
import ApplicantEditDialog from './ApplicantEditDialog.tsx'

interface Props {
  applicant: Applicant
  /** 이 지원자를 저장하는 중. */
  saving: boolean
  onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
}

/** 정보 수정 버튼과 창. */
function EditApplicant({ applicant, saving, onSave }: Props) {
  const { isOpen, open, close } = useDisclosure()

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={saving}
        className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
      >
        정보 수정
      </button>
      {isOpen && <ApplicantEditDialog applicant={applicant} onSave={onSave} onClose={close} />}
    </>
  )
}

export default EditApplicant

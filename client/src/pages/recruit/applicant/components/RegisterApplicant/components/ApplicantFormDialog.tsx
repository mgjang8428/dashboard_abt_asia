import type { NewApplicant } from '../../../../../../model/recruit/applicantApi.ts'
import { useApplicantForm } from '../../../hooks/useApplicantForm.ts'
import { useBlockFileDrop } from '../hooks/useBlockFileDrop.ts'
import RegisterFormFrame from './RegisterFormFrame.tsx'

interface Props {
  postingId: string
  postingTitle: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
  onClose: () => void
}

/** 지원자 등록 창. 그리면 바로 열린다. */
function ApplicantFormDialog({ postingId, postingTitle, names, onSave, onClose }: Props) {
  const model = useApplicantForm({ postingId, names, onSave })
  useBlockFileDrop()

  return <RegisterFormFrame postingTitle={postingTitle} model={model} onClose={onClose} />
}

export default ApplicantFormDialog

import type { NewApplicant } from '../../../../../../model/recruit/applicantApi.ts'
import { useApplicantForm } from '../../../hooks/useApplicantForm.ts'
import ApplicantFormWindow from '../../ApplicantFormWindow/ApplicantFormWindow.tsx'

interface Props {
  postingId: string
  postingTitle: string
  /** 이 공고에 있는 지원자의 이름. */
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
  onClose: () => void
}

/** 지원자 등록 창. 그리면 바로 열린다. */
function RegisterApplicantDialog({ postingId, postingTitle, names, onSave, onClose }: Props) {
  const model = useApplicantForm({ postingId, names, onSave })

  return (
    <ApplicantFormWindow
      title="지원자 등록"
      postingTitle={postingTitle}
      discardTitle="등록 취소"
      submitLabel="등록"
      savingLabel="등록하는 중..."
      model={model}
      hasMemo
      onClose={onClose}
    />
  )
}

export default RegisterApplicantDialog

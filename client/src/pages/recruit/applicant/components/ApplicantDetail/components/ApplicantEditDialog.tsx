import type { ApplicantProfile } from '../../../../../../model/recruit/applicantApi.ts'
import type { Applicant } from '../../../../../../model/recruit/postingApi.ts'
import { useApplicantEdit } from '../../../hooks/useApplicantForm.ts'
import ApplicantFormWindow from '../../ApplicantFormWindow/ApplicantFormWindow.tsx'

interface Props {
  applicant: Applicant
  onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
  onClose: () => void
}

/** 지원자 정보 수정 창. 그리면 지금 값이 채워진 채 열린다. */
function ApplicantEditDialog({ applicant, onSave, onClose }: Props) {
  const model = useApplicantEdit(applicant, onSave)

  return (
    <ApplicantFormWindow
      title="정보 수정"
      postingTitle={model.postingTitle}
      discardTitle="수정 취소"
      submitLabel="저장"
      savingLabel="저장 중..."
      model={model}
      noValidate
      unreadable={model.unreadable}
      onClose={onClose}
    />
  )
}

export default ApplicantEditDialog

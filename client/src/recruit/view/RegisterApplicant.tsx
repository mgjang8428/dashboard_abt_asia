import { useState } from 'react'
import type { NewApplicant } from '../model/applicantApi.ts'
import ApplicantFormDialog from './ApplicantFormDialog.tsx'

interface Props {
  postingId: string
  names: string[]
  onSave: (applicant: NewApplicant) => Promise<void>
}

/** 지원자 등록 버튼과 창. 보드를 다시 불러오면 함께 사라진다. */
function RegisterApplicant({ postingId, names, onSave }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="ml-auto">
        지원자 등록
      </button>
      {open && (
        <ApplicantFormDialog postingId={postingId} names={names} onSave={onSave} onClose={() => setOpen(false)} />
      )}
    </>
  )
}

export default RegisterApplicant

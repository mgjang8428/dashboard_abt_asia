import { useEffect, useRef } from 'react'
import type { Applicant } from '../../../../../prototype/mockApplicants.ts'
import TagBadge from './TagBadge.tsx'

/** 지원자 메모 보기 창. 브라우저 기본 dialog를 모달로 띄운다. 메모 수정은 등록/수정 창에서 한다. */
function ApplicantMemoDialog({ applicant, onClose }: { applicant: Applicant; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    // ESC로 닫아도 onClose가 불린다.
    <dialog id="recruit-applicant-memo" ref={dialogRef} onClose={onClose} className="w-full max-w-md">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <h4>{applicant.name} 메모</h4>
          <TagBadge tag={applicant.tag} />
        </div>

        <p className="rounded-xs border border-gray-200 bg-gray-50 p-3 text-sm whitespace-pre-wrap text-gray-800">
          {applicant.memo}
        </p>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
            닫기
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default ApplicantMemoDialog

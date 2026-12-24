import { useState } from 'react'
import { STAGE_LABELS } from '../model/board.ts'
import type { Applicant } from '../model/postingApi.ts'
import ApplicantCard from './ApplicantCard.tsx'

interface Props {
  applicants: Applicant[]
  selectedId: number | null
  onToggle: (applicantId: number) => void
}

/** 보류와 불합격을 묶은 칸. 처음에는 접혀 있다. */
function ClosedApplicants({ applicants, selectedId, onToggle }: Props) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-md border border-dashed border-gray-300 p-2">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="w-full bg-transparent px-2 py-1 text-left text-gray-700 hover:bg-gray-100"
      >
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span> 보류·불합격 {applicants.length}
      </button>
      {expanded && applicants.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {applicants.map((applicant) => (
            <ApplicantCard
              key={applicant.applicant_id}
              applicant={applicant}
              selected={applicant.applicant_id === selectedId}
              stageLabel={STAGE_LABELS[applicant.stage]}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ClosedApplicants

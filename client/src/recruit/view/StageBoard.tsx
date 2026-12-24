import { waitingFor, type BoardColumn } from '../model/board.ts'
import ApplicantCard from './ApplicantCard.tsx'

interface Props {
  columns: BoardColumn[]
  interviewers: string[]
  selectedId: number | null
  onToggle: (applicantId: number) => void
}

/** 6칸 보드. 좁은 화면에서는 가로로 스크롤한다. */
function StageBoard({ columns, interviewers, selectedId, onToggle }: Props) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[60rem] grid-cols-6 gap-3">
        {columns.map((column) => (
          <section key={column.stage} aria-label={column.label} className="flex flex-col gap-2 rounded-md bg-gray-100 p-2">
            <div className="px-1">
              <h5 className="font-bold">{column.label}</h5>
              <p className="text-3xl font-bold text-gray-900 tabular-nums">{column.applicants.length}</p>
              <p className="text-xs text-gray-500">{column.description}</p>
            </div>
            {column.applicants.map((applicant) => (
              <ApplicantCard
                key={applicant.applicant_id}
                applicant={applicant}
                selected={applicant.applicant_id === selectedId}
                waiting={waitingFor(applicant, interviewers)}
                onToggle={onToggle}
              />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

export default StageBoard

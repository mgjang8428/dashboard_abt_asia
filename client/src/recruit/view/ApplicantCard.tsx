import { cardDaysText, roundText } from '../model/board.ts'
import type { Applicant } from '../model/postingApi.ts'

interface Props {
  applicant: Applicant
  selected: boolean
  /** 기다리는 사람. 없으면 셋째 줄을 보여주지 않는다. */
  waiting?: string | null
  /** 여러 단계를 묶은 칸에서 보여줄 단계 이름. */
  stageLabel?: string
  onToggle: (applicantId: number) => void
}

function ApplicantCard({ applicant, selected, waiting, stageLabel, onToggle }: Props) {
  const round = roundText(applicant)
  const tone = applicant.is_overdue
    ? 'bg-orange-100 text-amber-900 hover:bg-orange-200'
    : 'bg-white text-gray-700 hover:bg-gray-50'
  const border = selected ? 'border-[#9E1F24] ring-1 ring-[#9E1F24]' : 'border-gray-200'

  return (
    <button
      type="button"
      onClick={() => onToggle(applicant.applicant_id)}
      aria-pressed={selected}
      className={`flex w-full flex-col items-start gap-0.5 border px-3 py-2 text-left font-normal wrap-anywhere ${tone} ${border}`}
    >
      <span>
        <span className="font-bold">{applicant.name}</span>
        {round && <span className="ml-1.5 text-xs font-semibold">{round}</span>}
      </span>
      {stageLabel && <span className="text-xs font-semibold">{stageLabel}</span>}
      <span className="text-xs">{cardDaysText(applicant)}</span>
      {waiting && <span className="text-xs">대기: {waiting}</span>}
    </button>
  )
}

export default ApplicantCard

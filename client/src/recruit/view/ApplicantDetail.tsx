import type { ApplicantStage } from '../model/postingApi.ts'
import type { Detail, DetailItem } from '../viewmodel/boardDisplay.ts'
import MoveStage from './MoveStage.tsx'

function itemValue({ value, linkText }: DetailItem) {
  if (!value) return '없음'
  if (!linkText) return value
  return (
    <a href={value} target="_blank" rel="noopener noreferrer">
      {linkText}
    </a>
  )
}

/** 고른 지원자의 상세 패널. 응답에 없는 값은 이름표도 보여주지 않는다. */
interface Props {
  detail: Detail
  /** 옮길 수 없는 사람에게는 없다. */
  onMove?: (applicantId: number, stage: ApplicantStage) => void
}

function ApplicantDetail({ detail, onMove }: Props) {
  return (
    <section aria-label="지원자 상세" className="rounded-md border border-gray-200 bg-white p-4">
      <h4 className="wrap-anywhere">{detail.name}</h4>
      <p className="text-sm text-gray-500">
        {detail.stageText}
      </p>
      {onMove && (
        <MoveStage
          stage={detail.stage}
          saving={detail.saving}
          onMove={(stage) => onMove(detail.applicant_id, stage)}
        />
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {detail.items.map((item) => (
          <div key={item.label} className="contents">
            <dt>{item.label}</dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere">{itemValue(item)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default ApplicantDetail

import type { ApplicantProfile } from '../model/applicantApi.ts'
import type { ApplicantStage } from '../model/postingApi.ts'
import type { Detail, DetailItem } from '../viewmodel/boardDisplay.ts'
import DeleteApplicant from './DeleteApplicant.tsx'
import EditApplicant from './EditApplicant.tsx'
import MemoField from './MemoField.tsx'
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

/** 지원자를 고치는 동작. */
export interface ApplicantEditing {
  onSave: (applicantId: number, updatedAt: string, changes: Partial<ApplicantProfile>) => Promise<void>
  onMemoChange: (applicantId: number, value: string) => void
  onMemoSave: (applicantId: number) => void
  onDelete: (applicantId: number) => void
}

interface Props {
  detail: Detail
  /** 옮길 수 없는 사람에게는 없다. */
  onMove?: (applicantId: number, stage: ApplicantStage) => void
  /** 고칠 수 없는 사람에게는 없다. */
  editing?: ApplicantEditing
}

/** 고른 지원자의 상세 패널. 응답에 없는 값은 이름표도 보여주지 않는다. */
function ApplicantDetail({ detail, onMove, editing }: Props) {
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
      {editing && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <EditApplicant applicant={detail.applicant} saving={detail.saving} onSave={editing.onSave} />
          <DeleteApplicant
            name={detail.name}
            saving={detail.saving}
            onDelete={() => editing.onDelete(detail.applicant_id)}
          />
        </div>
      )}
      {editing && detail.deleteError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {detail.deleteError}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {detail.items.map((item) => (
          <div key={item.label} className="contents">
            <dt>{item.label}</dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere">{itemValue(item)}</dd>
          </div>
        ))}
      </dl>
      {editing && detail.memo && (
        <MemoField
          memo={detail.memo}
          saving={detail.saving}
          onChange={(value) => editing.onMemoChange(detail.applicant_id, value)}
          onSave={() => editing.onMemoSave(detail.applicant_id)}
        />
      )}
    </section>
  )
}

export default ApplicantDetail

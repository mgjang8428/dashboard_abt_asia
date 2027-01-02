import type { ApplicantStage } from '../../../../../model/recruit/postingApi.ts'
import type { Detail, DetailItem } from '../../../hooks/boardDisplay.ts'
import DeleteApplicant from './components/DeleteApplicant.tsx'
import DetailIcon from './components/DetailIcon.tsx'
import EditApplicant from './components/EditApplicant.tsx'
import MemoField from './components/MemoField.tsx'
import MoveStage from './components/MoveStage.tsx'
import PreviousApplication from './components/PreviousApplication.tsx'
import { useApplicantDetail, type ApplicantEditing } from './hooks/useApplicantDetail.ts'

function itemValue({ value, links, skills }: DetailItem) {
  if (skills) {
    if (skills.length === 0) return '없음'
    return (
      <div className="flex flex-wrap gap-1.5">
        {skills.map((skill) => (
          <span key={skill} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
            {skill}
          </span>
        ))}
      </div>
    )
  }
  if (!links) return value || '없음'
  if (links.length === 0) return '없음'
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link) => (
        <a
          key={link.label}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2.5 py-1 font-semibold text-gray-900 hover:bg-gray-200 hover:no-underline"
        >
          <DetailIcon name={link.icon} />
          {link.label}
        </a>
      ))}
    </div>
  )
}

/** 상세 칸의 항목 한 줄. */
function ItemRow({ item }: { item: DetailItem }) {
  return (
    <div className="contents">
      <dt className="flex items-center gap-2 self-start py-1 font-normal text-gray-500">
        <DetailIcon name={item.icon} />
        {item.label}
      </dt>
      <dd className={`min-w-0 whitespace-pre-wrap wrap-anywhere ${item.links?.length ? '' : 'py-1'}`}>{itemValue(item)}</dd>
    </div>
  )
}

interface Props {
  detail: Detail
  /** 옮길 수 없는 사람에게는 없다. */
  onMove?: (applicantId: number, stage: ApplicantStage) => void
  /** 고칠 수 없는 사람에게는 없다. */
  editing?: ApplicantEditing
}

function DetailPanel({ detail, onMove, editing }: Props) {
  const memo = editing && detail.memo

  return (
    <section aria-label="지원자 상세" className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <div className="border-b border-gray-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="min-w-0 text-xl wrap-anywhere">{detail.name}</h4>
          {onMove ? (
            <MoveStage
              stage={detail.stage}
              stageText={detail.stageText}
              saving={detail.saving}
              onMove={(stage) => onMove(detail.applicant_id, stage)}
            />
          ) : (
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              {detail.stageText}
            </span>
          )}
          {detail.days && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                detail.days.overdue ? 'bg-orange-100 text-amber-900' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {detail.days.text}
            </span>
          )}
          {editing && (
            <div className="ml-auto flex gap-2">
              <EditApplicant applicant={detail.applicant} saving={detail.saving} onSave={editing.onSave} />
              <DeleteApplicant
                name={detail.name}
                saving={detail.saving}
                onDelete={() => editing.onDelete(detail.applicant_id)}
              />
            </div>
          )}
        </div>
        {detail.sourceApplicantId !== null && <PreviousApplication sourceApplicantId={detail.sourceApplicantId} />}
      </div>
      {editing && detail.deleteError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {detail.deleteError}
        </p>
      )}
      <div className={`mt-4 grid items-start gap-5 ${memo ? 'md:grid-cols-2 md:gap-6' : ''}`}>
        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm">
          {detail.items.map((item) => (
            <ItemRow key={item.label} item={item} />
          ))}
        </dl>
        {memo && (
          <MemoField
            memo={memo}
            saving={detail.saving}
            onChange={(value) => editing.onMemoChange(detail.applicant_id, value)}
            onCancel={() => editing.onMemoCancel(detail.applicant_id)}
            onSave={() => editing.onMemoSave(detail.applicant_id)}
          />
        )}
      </div>
    </section>
  )
}

/** 고른 지원자의 상세 패널. 응답에 없는 값은 이름표도 보여주지 않는다. */
function ApplicantDetail() {
  const { detail, onMove, editing } = useApplicantDetail()
  if (!detail) return null
  // 다른 지원자를 고르면 열린 창 같은 하위 상태를 처음으로 돌린다
  return <DetailPanel key={detail.applicant_id} detail={detail} onMove={onMove} editing={editing} />
}

export default ApplicantDetail

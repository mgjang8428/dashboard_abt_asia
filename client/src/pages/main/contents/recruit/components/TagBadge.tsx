import type { ApplicantTag } from '../../../../../prototype/mockApplicants.ts'

/** 태그별 색. 검토 전은 회색, 서류합격은 파랑, 실무면접은 초록, 보류는 노랑, 불합격은 빨강. */
const tagStyles: Record<ApplicantTag, string> = {
  '검토 전': 'bg-gray-100 text-gray-700',
  서류합격: 'bg-blue-50 text-blue-700',
  실무면접: 'bg-green-50 text-green-700',
  보류: 'bg-amber-50 text-amber-700',
  불합격: 'bg-red-50 text-red-700',
}

/** 지원자 태그 표시. count를 주면 '검토 전 2'처럼 개수를 함께 보여준다. */
function TagBadge({ tag, count }: { tag: ApplicantTag; count?: number }) {
  return (
    <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tagStyles[tag]}`}>
      {tag}
      {count !== undefined && ` ${count}`}
    </span>
  )
}

export default TagBadge

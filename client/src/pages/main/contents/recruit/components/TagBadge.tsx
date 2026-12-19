import type { ApplicantTag } from '../../../../../prototype/mockApplicants.ts'

/** 태그별 색. 신규는 파랑, 보류는 노랑, 탈락은 빨강. */
const tagStyles: Record<ApplicantTag, string> = {
  신규: 'bg-blue-50 text-blue-700',
  보류: 'bg-amber-50 text-amber-700',
  탈락: 'bg-red-50 text-red-700',
}

/** 지원자 태그 표시. count를 주면 '신규 2'처럼 개수를 함께 보여준다. */
function TagBadge({ tag, count }: { tag: ApplicantTag; count?: number }) {
  return (
    <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tagStyles[tag]}`}>
      {tag}
      {count !== undefined && ` ${count}`}
    </span>
  )
}

export default TagBadge

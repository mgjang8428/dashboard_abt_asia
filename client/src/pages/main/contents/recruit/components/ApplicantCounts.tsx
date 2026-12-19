import { applicantTags } from '../../../../../prototype/mockApplicants.ts'
import { useRecruitStore } from '../../../../../stores/recruitStore.ts'
import TagBadge from './TagBadge.tsx'

/** 공고 하나의 지원자 수와 태그별 인원. 예: 5명 [신규 2] [보류 1]. 0명인 태그는 보여주지 않는다. */
function ApplicantCounts({ postingId }: { postingId: string }) {
  const applicants = useRecruitStore((state) => state.applicants).filter((a) => a.postingId === postingId)

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 font-medium">{applicants.length}명</span>
      {applicantTags.map((tag) => {
        const count = applicants.filter((a) => a.tag === tag).length
        return count > 0 && <TagBadge key={tag} tag={tag} count={count} />
      })}
    </span>
  )
}

export default ApplicantCounts

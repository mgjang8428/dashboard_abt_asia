import { applicantTags } from '../../../../../prototype/mockApplicants.ts'
import { useRecruitStore } from '../../../../../stores/recruitStore.ts'

/**
 * 공고 표 한 줄의 지원자 칸들: 전체 인원, 태그별 인원 순서로 칸(td)을 하나씩 만든다.
 * 0명은 흐린 0으로 보여준다. 열 머리는 공고 목록 표에서 같은 순서로 그린다.
 */
function ApplicantCounts({ postingId }: { postingId: string }) {
  const applicants = useRecruitStore((state) => state.applicants).filter((a) => a.postingId === postingId)
  const counts = [applicants.length, ...applicantTags.map((tag) => applicants.filter((a) => a.tag === tag).length)]

  return (
    <>
      {counts.map((count, i) => (
        <td key={i} className={`text-center ${i === 0 ? 'font-semibold' : ''} ${count === 0 ? 'text-gray-400' : ''}`}>
          {count}
        </td>
      ))}
    </>
  )
}

export default ApplicantCounts

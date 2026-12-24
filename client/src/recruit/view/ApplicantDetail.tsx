import type { ReactNode } from 'react'
import { daysLabel, roundText, salaryText, STAGE_LABELS } from '../model/board.ts'
import type { Applicant } from '../model/postingApi.ts'

function fileLink(link: string | null) {
  return (
    link && (
      <a href={link} target="_blank" rel="noopener noreferrer">
        열기
      </a>
    )
  )
}

/** 고른 지원자의 상세 패널. 응답에 없는 값은 이름표도 보여주지 않는다. */
function ApplicantDetail({ applicant }: { applicant: Applicant }) {
  const { days_in_stage, desired_salary, memo, email } = applicant
  const round = roundText(applicant)
  const items: [label: string, value: ReactNode][] = []
  if (days_in_stage !== undefined) items.push(['며칠째', days_in_stage === null ? null : daysLabel(days_in_stage)])
  if (email !== undefined) items.push(['이메일', email])
  items.push(
    ['지원일', applicant.applied_on],
    ['경력 요약', applicant.career_summary],
    ['이력서', fileLink(applicant.resume_link)],
    ['포트폴리오', fileLink(applicant.portfolio_link)],
  )
  if (desired_salary !== undefined) items.push(['희망 연봉', salaryText(desired_salary)])
  if (memo !== undefined) items.push(['메모', memo])

  return (
    <section aria-label="지원자 상세" className="rounded-md border border-gray-200 bg-white p-4">
      <h4 className="wrap-anywhere">{applicant.name}</h4>
      <p className="text-sm text-gray-500">
        {STAGE_LABELS[applicant.stage]}
        {round && ` · ${round}`}
      </p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {items.map(([label, value]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere">{value || '없음'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default ApplicantDetail

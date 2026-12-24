import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Applicant } from '../../../src/recruit/model/postingApi.ts'
import ApplicantDetail from '../../../src/recruit/view/ApplicantDetail.tsx'

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'OFFER',
  interview_round: 1,
  applied_on: '2026-12-01',
  career_summary: '<b>경력</b>',
  portfolio_link: null,
  resume_link: 'https://example.com/resume',
}

describe('ApplicantDetail', () => {
  it('응답에 없는 값은 이름표도 만들지 않는다', () => {
    const html = renderToStaticMarkup(<ApplicantDetail applicant={applicant} />)

    expect(html).not.toContain('며칠째')
    expect(html).not.toContain('희망 연봉')
    expect(html).not.toContain('메모')
  })

  it('값이 비어 있으면 "없음"으로, 글은 일반 텍스트로, 링크는 새 탭으로 보여준다', () => {
    const html = renderToStaticMarkup(
      <ApplicantDetail applicant={{ ...applicant, days_in_stage: null, desired_salary: '', memo: '' }} />,
    )

    for (const label of ['며칠째', '희망 연봉', '메모']) {
      expect(html).toMatch(new RegExp(`${label}</dt><dd[^>]*>없음</dd>`))
    }
    expect(html).toContain('&lt;b&gt;경력&lt;/b&gt;')
    expect(html).toContain('href="https://example.com/resume" target="_blank" rel="noopener noreferrer"')
  })
})

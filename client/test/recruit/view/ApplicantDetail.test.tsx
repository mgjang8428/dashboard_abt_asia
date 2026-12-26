import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Applicant } from '../../../src/recruit/model/postingApi.ts'
import ApplicantDetail from '../../../src/recruit/view/ApplicantDetail.tsx'
import { toDetail } from '../../../src/recruit/viewmodel/boardDisplay.ts'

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
    const html = renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} />)

    expect(html).not.toContain('며칠째')
    expect(html).not.toContain('희망 연봉')
    expect(html).not.toContain('메모')
    expect(html).not.toContain('이메일')
  })

  it('관리자에게 온 이메일을 보여주고, 희망 연봉은 만원으로 보여준다', () => {
    const html = renderToStaticMarkup(
      <ApplicantDetail detail={toDetail({ ...applicant, email: 'a@example.com', desired_salary: '4500' })} />,
    )

    expect(html).toMatch(/이메일<\/dt><dd[^>]*>a@example.com<\/dd>/)
    expect(html).toMatch(/희망 연봉<\/dt><dd[^>]*>4,500만원<\/dd>/)
  })

  it('옮길 수 있는 사람에게만 단계를 고르는 칸을 보여주고, 지금 단계면 옮기기를 막는다', () => {
    expect(renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} />)).not.toContain('<select')

    const html = renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} onMove={() => {}} />)

    expect(html).toContain('옮길 단계<select')
    expect(html.match(/<option /g)).toHaveLength(8)
    expect(html).toMatch(/<option value="OFFER" selected="">/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>옮기기<\/button>/)
  })

  it('차수는 면접요청과 면접완료에서만 보여준다', () => {
    const render = (stage: Applicant['stage']) =>
      renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, stage })} />)

    expect(render('INTERVIEW_DONE')).toContain('1차')
    expect(render('EVALUATION')).not.toContain('1차')
  })

  it('값이 비어 있으면 "없음"으로, 글은 일반 텍스트로, 링크는 새 탭으로 보여준다', () => {
    const html = renderToStaticMarkup(
      <ApplicantDetail detail={toDetail({ ...applicant, days_in_stage: null, desired_salary: '', memo: '' })} />,
    )

    for (const label of ['며칠째', '희망 연봉', '메모']) {
      expect(html).toMatch(new RegExp(`${label}</dt><dd[^>]*>없음</dd>`))
    }
    expect(html).toContain('&lt;b&gt;경력&lt;/b&gt;')
    expect(html).toContain('href="https://example.com/resume" target="_blank" rel="noopener noreferrer"')
  })

  it('이력서 링크는 "PDF 이력서 열기", 포트폴리오 링크는 "열기"로 보여준다', () => {
    const html = renderToStaticMarkup(
      <ApplicantDetail detail={toDetail({ ...applicant, portfolio_link: 'https://example.com/portfolio' })} />,
    )

    expect(html).toMatch(/href="https:\/\/example\.com\/resume"[^>]*>PDF 이력서 열기<\/a>/)
    expect(html).toMatch(/href="https:\/\/example\.com\/portfolio"[^>]*>열기<\/a>/)
  })

  it('이력서 링크가 null이면 "없음"이고, 필드가 없으면 이름표도 없다', () => {
    const { resume_link: _resume, ...hidden } = applicant

    expect(renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, resume_link: null })} />)).toMatch(
      /이력서<\/dt><dd[^>]*>없음<\/dd>/,
    )
    expect(renderToStaticMarkup(<ApplicantDetail detail={toDetail(hidden)} />)).not.toContain('이력서')
  })
})

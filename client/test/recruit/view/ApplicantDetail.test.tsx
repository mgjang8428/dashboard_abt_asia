import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Applicant } from '../../../src/recruit/model/postingApi.ts'
import ApplicantDetail from '../../../src/recruit/view/ApplicantDetail.tsx'
import ApplicantEditDialog from '../../../src/recruit/view/ApplicantEditDialog.tsx'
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

const editing = { onSave: async () => {}, onMemoChange: () => {}, onMemoSave: () => {}, onDelete: () => {} }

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

    for (const label of ['며칠째', '희망 연봉']) {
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

  it('고칠 수 있는 사람에게만 정보 수정과 메모 입력 칸을 보여준다', () => {
    const detail = toDetail({ ...applicant, memo: '한 줄 메모' })
    const viewer = renderToStaticMarkup(<ApplicantDetail detail={detail} />)

    for (const text of ['정보 수정', '메모', '<input', '삭제']) {
      expect(viewer).not.toContain(text)
    }

    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)

    expect(html).toContain('정보 수정</button>')
    expect(html).toContain('삭제</button>')
    expect(html).toMatch(/<input[^>]*maxLength="200"[^>]*value="한 줄 메모"/)
    expect(html).toMatch(/<button type="submit" disabled="">저장<\/button>/)
  })

  it('저장하는 동안에는 옮기기, 정보 수정, 메모 저장을 모두 막는다', () => {
    const detail = toDetail({ ...applicant, memo: '' }, { saving: true, memoDraft: '새 메모' })
    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} onMove={() => {}} editing={editing} />)

    expect(html).toMatch(/<select disabled=""/)
    expect(html).toMatch(/<input[^>]*disabled=""/)
    expect(html.match(/<button[^>]*>/g)!.every((button) => button.includes('disabled=""'))).toBe(true)
  })

  it('메모를 저장하지 못하면 적은 값과 이유를 보여준다', () => {
    const detail = toDetail({ ...applicant, memo: '' }, { memoDraft: '새 메모', memoError: '다른 사람이 먼저 바꿨습니다' })
    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)

    expect(html).toContain('value="새 메모"')
    expect(html).toContain('다른 사람이 먼저 바꿨습니다')
    expect(html).toMatch(/<button type="submit">저장<\/button>/)
  })

  it('정보 수정 창은 지금 값을 채우고, 메모 칸이 없으며, 읽을 수 없는 칸을 알린다', () => {
    const source = { ...applicant, applied_on: '12월 1일', resume_link: null, portfolio_link: 'https://example.com/p' }
    const html = renderToStaticMarkup(
      <ApplicantEditDialog applicant={source} onSave={editing.onSave} onClose={() => {}} />,
    )

    expect(html).toContain('value="지원자A"')
    expect(html).toContain('value="https://example.com/p"')
    expect(html).not.toContain('한 줄 메모')
    expect(html).toContain('noValidate=""')
    expect(html.match(/시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다/g)).toHaveLength(2)
  })

  it('삭제하지 못한 이유를 보여준다', () => {
    const detail = toDetail(applicant, { deleteError: '지원자가 없습니다' })

    expect(renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)).toContain('지원자가 없습니다')
  })
})

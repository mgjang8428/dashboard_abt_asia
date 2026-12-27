import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Applicant } from '../../../../../../src/model/recruit/postingApi.ts'
import ApplicantDetail from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/ApplicantDetail.tsx'
import ApplicantEditDialog from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/ApplicantEditDialog.tsx'
import StagePopup from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/StagePopup.tsx'
import { toDetail } from '../../../../../../src/pages/recruit/hooks/boardDisplay.ts'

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

const editing = {
  onSave: async () => {},
  onMemoChange: () => {},
  onMemoCancel: () => {},
  onMemoSave: () => {},
  onDelete: () => {},
}

describe('ApplicantDetail', () => {
  it('응답에 없는 값은 이름표도 만들지 않는다', () => {
    const html = renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} />)

    expect(html).not.toContain('일째')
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

  it('옮길 수 있는 사람에게만 단계 칩이 버튼이다', () => {
    const viewer = renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} />)

    expect(viewer).toContain('오퍼레터</span>')
    expect(viewer).not.toContain('<button')

    const html = renderToStaticMarkup(<ApplicantDetail detail={toDetail(applicant)} onMove={() => {}} />)

    expect(html).toMatch(/<button type="button" aria-expanded="false" aria-haspopup="dialog"[^>]*>오퍼레터 /)
    expect(html).not.toContain('type="radio"')
  })

  it('옮기는 창은 라디오 8개이고 보류와 불합격을 구분선 아래에 두며, 지금 단계면 옮기기를 막는다', () => {
    const html = renderToStaticMarkup(<StagePopup stage="OFFER" onMove={() => {}} onCancel={() => {}} />)
    const [above, below] = html.split('border-t border-gray-200 pt-1')

    expect(html.match(/type="radio"/g)).toHaveLength(8)
    expect(above.match(/type="radio"/g)).toHaveLength(6)
    expect(below).toContain('보류')
    expect(below).toContain('불합격')
    expect(html.match(/>지금</g)).toHaveLength(1)
    expect(html).toMatch(/checked="" value="OFFER"\/><span[^>]*>오퍼레터<\/span><span[^>]*>지금</)
    expect(html).toMatch(/<button type="submit" disabled="">옮기기<\/button>/)
  })

  it('며칠째 칩은 오래 멈췄을 때만 주황이고, 값이 응답에 없으면 없다', () => {
    const render = (changes: Partial<Applicant>) =>
      renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, ...changes })} />)

    expect(render({ days_in_stage: 4, is_overdue: true })).toMatch(/bg-orange-100[^>]*>4일째</)
    expect(render({ days_in_stage: 4, is_overdue: false })).toMatch(/bg-gray-100[^>]*>4일째</)
    expect(render({ days_in_stage: null, is_overdue: false })).toMatch(/bg-gray-100[^>]*>날짜 없음</)
    expect(render({})).not.toContain('일째')
  })

  it('차수는 면접요청과 면접완료에서만 보여준다', () => {
    const render = (stage: Applicant['stage']) =>
      renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, stage })} />)

    expect(render('INTERVIEW_DONE')).toContain('1차')
    expect(render('EVALUATION')).not.toContain('1차')
  })

  it('값이 비어 있으면 "없음"으로, 글은 일반 텍스트로 보여준다', () => {
    const html = renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, desired_salary: '' })} />)

    expect(html).toMatch(/희망 연봉<\/dt><dd[^>]*>없음<\/dd>/)
    expect(html).toContain('&lt;b&gt;경력&lt;/b&gt;')
  })

  it('서류는 "이력서"와 "포트폴리오"를 새 탭 링크로 보여준다', () => {
    const html = renderToStaticMarkup(
      <ApplicantDetail detail={toDetail({ ...applicant, portfolio_link: 'https://example.com/portfolio' })} />,
    )

    expect(html).toMatch(/href="https:\/\/example\.com\/resume" target="_blank" rel="noopener noreferrer"[^>]*>.*?이력서<\/a>/)
    expect(html).toMatch(/href="https:\/\/example\.com\/portfolio" target="_blank"[^>]*>.*?포트폴리오<\/a>/)
  })

  it('열 수 있는 서류만 보여주고, 하나도 없으면 "없음"이다', () => {
    const render = (changes: Partial<Applicant>) =>
      renderToStaticMarkup(<ApplicantDetail detail={toDetail({ ...applicant, ...changes })} />)

    expect(render({})).not.toContain('포트폴리오')
    for (const resume_link of [null, '', undefined]) {
      const html = render({ resume_link, portfolio_link: null })

      expect(html).toMatch(/서류<\/dt><dd[^>]*>없음<\/dd>/)
      expect(html).not.toContain('<a ')
    }
  })

  it('고칠 수 있는 사람에게만 정보 수정, 삭제, 글로 된 메모를 보여준다', () => {
    const detail = toDetail({ ...applicant, memo: '한 줄 메모', memo_updated_at: '2026-12-23T15:30:00Z' })
    const viewer = renderToStaticMarkup(<ApplicantDetail detail={detail} />)

    for (const text of ['정보 수정', '메모', '<input', '삭제', '<button']) {
      expect(viewer).not.toContain(text)
    }

    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)

    expect(html).toContain('정보 수정</button>')
    expect(html).toContain('삭제</button>')
    expect(html).toContain('수정</button>')
    expect(html).toContain('한 줄 메모</p>')
    expect(html).toContain('12/24 수정</p>')
    expect(html).not.toContain('<input')
  })

  it('메모가 없으면 "메모가 없습니다"이고 날짜를 보여주지 않는다', () => {
    const detail = toDetail({ ...applicant, memo: '', memo_updated_at: '2026-12-24T10:00:00+09:00' })
    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)

    expect(html).toContain('메모가 없습니다')
    expect(html).not.toContain('12/24')
  })

  it('저장하는 동안에는 단계 칩, 정보 수정, 삭제, 메모를 모두 막는다', () => {
    for (const memoDraft of [undefined, '새 메모']) {
      const detail = toDetail({ ...applicant, memo: '' }, { saving: true, memoDraft })
      const html = renderToStaticMarkup(<ApplicantDetail detail={detail} onMove={() => {}} editing={editing} />)

      expect(html.match(/<(button|input)[^>]*>/g)!.every((tag) => tag.includes('disabled=""'))).toBe(true)
    }
  })

  it('메모를 저장하지 못하면 적은 값과 이유를 보여준다', () => {
    const detail = toDetail({ ...applicant, memo: '' }, { memoDraft: '새 메모', memoError: '다른 사람이 먼저 바꿨습니다' })
    const html = renderToStaticMarkup(<ApplicantDetail detail={detail} editing={editing} />)

    expect(html).toMatch(/<input[^>]*maxLength="200"[^>]*value="새 메모"/)
    expect(html).toContain('다른 사람이 먼저 바꿨습니다')
    expect(html).toContain('취소</button>')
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

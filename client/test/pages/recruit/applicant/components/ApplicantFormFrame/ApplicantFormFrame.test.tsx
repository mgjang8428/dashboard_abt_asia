import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { emptyApplicantForm, MAX_LENGTHS } from '../../../../../../src/model/recruit/applicantForm.ts'
import type { Applicant } from '../../../../../../src/model/recruit/postingApi.ts'
import ApplicantEditDialog from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/ApplicantEditDialog.tsx'
import ApplicantFormFrame from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormFrame/ApplicantFormFrame.tsx'
import ApplicantFormDialog from '../../../../../../src/pages/recruit/applicant/components/RegisterApplicant/components/ApplicantFormDialog.tsx'
import { toResumeNotice, type ApplicantFormModel } from '../../../../../../src/pages/recruit/applicant/hooks/useApplicantForm.ts'

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'ONBOARDING',
  interview_round: 1,
  applied_on: '2026-12-01',
  career_summary: '',
  portfolio_link: '',
  resume_link: '',
}

function render(state: Partial<ApplicantFormModel> = {}) {
  const model: ApplicantFormModel = {
    today: '2026-12-25',
    maxLengths: MAX_LENGTHS,
    form: emptyApplicantForm('2026-12-25'),
    saving: false,
    error: null,
    confirming: null,
    done: false,
    files: {},
    marks: {},
    reading: false,
    resumeNotice: null,
    pickFile: () => {},
    removeFile: () => {},
    isDone: () => false,
    change: () => {},
    submit: () => {},
    confirmDuplicate: () => {},
    requestClose: () => {},
    confirmDiscard: () => {},
    cancelConfirm: () => {},
    ...state,
  }
  return renderToStaticMarkup(
    <ApplicantFormFrame
      title="지원자 등록"
      submitLabel="등록"
      savingLabel="등록하는 중..."
      discardTitle="등록 취소"
      model={model}
      onClose={() => {}}
    />,
  )
}

const guides = [
  'Gemini로 파일에서 채우기',
  '시험 중입니다. 실제 지원자의 파일을 고르지 마세요',
  '고른 PDF는 Google Gemini로 보내 읽고, 이 앱에는 저장하지 않습니다',
  'PDF를 추가하면 지금 입력된 내용이 PDF 기준으로 변경됩니다',
]

const withSalary = (desired_salary: string) => ({ ...emptyApplicantForm('2026-12-25'), desired_salary })

describe('ApplicantFormFrame', () => {
  it('등록 창과 수정 창에 제목과 안내 세 줄, 이름표를 단 파일 입력이 보인다', () => {
    const register = renderToStaticMarkup(
      <ApplicantFormDialog postingId="P-1" names={[]} onSave={async () => {}} onClose={() => {}} />,
    )
    const edit = renderToStaticMarkup(
      <ApplicantEditDialog applicant={applicant} onSave={async () => {}} onClose={() => {}} />,
    )

    for (const html of [register, edit]) {
      for (const guide of guides) expect(html).toContain(guide)
      expect(html).toContain('aria-label="이력서 파일 선택"')
      expect(html).toContain('aria-label="포트폴리오 파일 선택"')
      expect(html).not.toContain('Gemini가 읽는 중...')
      expect(html).not.toContain('에서 읽음')
    }
  })

  it('읽는 동안에는 알림과 취소를 보여주고 저장을 막는다', () => {
    const html = render({ reading: true, files: { resume: { name: 'resume.pdf', status: 'reading' } } })

    expect(html).toMatch(/role="status"[^>]*>Gemini가 읽는 중\.\.\./)
    expect(html).toMatch(/aria-label="이력서 읽기 취소"[^>]*>취소</)
    expect(html).toMatch(/<button type="submit" disabled="">등록/)
  })

  it('읽은 칸에는 출처와 이전 값을, 끝난 뒤에는 완료 안내를 글자로 보여준다', () => {
    const html = render({
      files: { resume: { name: 'resume.pdf', status: 'done' } },
      form: { ...emptyApplicantForm('2026-12-25'), name: '새이름', email: 'new@example.com', career_summary: '새 경력', desired_salary: '4500' },
      marks: {
        name: { source: 'resume', previous: '' },
        email: { source: 'portfolio', previous: 'old@example.com' },
        career_summary: { source: 'resume', previous: '옛 경력' },
        desired_salary: { source: 'resume', previous: '4500' },
      },
      resumeNotice: '완료 안내',
    })

    expect(html).toContain('Gemini가 읽음')
    expect(html).toContain('aria-label="이력서 빼기"')
    expect(html).toContain('Gemini가 이력서에서 읽음')
    expect(html).toContain('Gemini가 포트폴리오에서 읽음')
    expect(html).toContain('이전 값: old@example.com')
    expect(html).toMatch(/<summary[^>]*>이전 값 보기<\/summary><p[^>]*>옛 경력</)
    // 처음이 비었거나 읽은 값과 같으면 이전 값을 숨긴다
    expect(html.match(/이전 값/g)).toHaveLength(2)
    expect(html).toMatch(/role="status"[^>]*>완료 안내</)
    expect(html).toContain('bg-blue-50')
    expect(html).toContain('<button type="submit">')
  })

  it('읽지 못한 이유를 파일 옆에 알리고, 저장하는 동안에는 고르거나 뺄 수 없다', () => {
    const files = { resume: { name: 'a.pdf', status: 'failed', error: '안내' } } as const

    expect(render({ files })).toMatch(/role="alert"[^>]*>안내</)
    const saving = render({ files, saving: true })
    expect(saving.match(/type="file"[^>]*disabled=""/g)).toHaveLength(2)
    expect(saving).toMatch(/<button[^>]*disabled=""[^>]*aria-label="이력서 빼기"/)
  })

  it.each([
    ['', true],
    ['4500', true],
    ['회사 내규에 따름', false],
    ['4,500', false],
    ['45.5', false],
  ])('희망 연봉이 "%s"일 때 만원 표시는 %s', (value, shown) => {
    const html = render({ form: withSalary(value) })

    expect(html.includes('>만원</span>')).toBe(shown)
    expect(html).toContain('숫자만 적으면 만원 단위입니다')
    expect(html).toMatch(/id="applicant-desired-salary" maxLength="100"/i)
    expect(html).not.toContain('inputMode')
    expect(html).not.toContain('inputmode')
  })
})

describe('toResumeNotice', () => {
  const empty = { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [] }

  it('바꾼 칸, 찾지 못한 칸, 직접 확인할 칸을 알린다', () => {
    expect(toResumeNotice({ resume: { ...empty, name: 'A', career_summary: 'B', desired_salary: '1' } })).toBe(
      '이름, 경력 요약, 희망 연봉을 바꿨습니다. 이메일은 찾지 못했습니다. Gemini가 읽은 값이라 틀릴 수 있으니 PDF와 비교한 뒤 저장해 주세요',
    )
    expect(toResumeNotice({ resume: { ...empty, invalid_fields: ['desired_salary'] } })).toBe(
      '이름, 이메일, 경력 요약은 찾지 못했습니다. 희망 연봉은 직접 확인해 주세요.',
    )
  })

  it('읽은 결과가 없거나 아무것도 찾지 못하면 알리지 않는다', () => {
    expect(toResumeNotice({})).toBeNull()
    expect(toResumeNotice({ resume: empty })).toBeNull()
  })
})

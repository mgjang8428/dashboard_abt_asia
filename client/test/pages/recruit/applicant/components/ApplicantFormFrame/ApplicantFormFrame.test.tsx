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
    ai: { status: 'on', provider: 'gemini' },
    file: null,
    readBy: null,
    marks: {},
    reading: false,
    resumeNotice: null,
    retryAi: () => {},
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
  'PDF 파일 형식만 가능합니다.',
  'AI는 실수할 수 있습니다. 데이터를 검토 후 저장해주세요.',
]

const OFF = 'AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요'

const providers = [
  ['gemini', 'Gemini', 'Claude'],
  ['claude', 'Claude', 'Gemini'],
] as const

const withSalary = (desired_salary: string) => ({ ...emptyApplicantForm('2026-12-25'), desired_salary })

describe('ApplicantFormFrame', () => {
  it('창을 열면 AI를 확인하는 중이라, 안내 두 줄과 막힌 파일 입력이 보인다', () => {
    const register = renderToStaticMarkup(
      <ApplicantFormDialog postingId="P-1" names={[]} onSave={async () => {}} onClose={() => {}} />,
    )
    const edit = renderToStaticMarkup(
      <ApplicantEditDialog applicant={applicant} onSave={async () => {}} onClose={() => {}} />,
    )

    for (const html of [register, edit]) {
      for (const guide of guides) expect(html).toContain(guide)
      expect(html).toContain('AI로 지원자 정보 입력')
      expect(html).toContain('사용하는 AI를 확인하는 중...')
      expect(html).toContain('aria-label="이력서 파일 선택"')
      expect(html.match(/type="file"[^>]*disabled=""/g)).toHaveLength(1)
      expect(html).not.toContain('Gemini')
      expect(html).not.toContain('Claude')
      expect(html.match(/type="file"/g)).toHaveLength(1)
      expect(html).not.toContain('읽는 중...')
      expect(html).not.toContain('에서 읽음')
    }
  })

  it.each(providers)('%s가 켜져 있으면 제목에 이름이 나오고 파일을 고를 수 있다', (provider, name, other) => {
    const html = render({ ai: { status: 'on', provider } })

    expect(html).toContain(`${name}로 지원자 정보 입력`)
    for (const guide of guides) expect(html).toContain(guide)
    expect(html).toContain('aria-label="이력서 파일 선택"')
    expect(html).not.toMatch(/type="file"[^>]*disabled/)
    expect(html).not.toContain(other)
  })

  it('확인하지 못하면 다시 시도를 보여주고 파일 고르기만 막는다', () => {
    const html = render({ ai: { status: 'failed' } })

    expect(html).toContain('AI로 지원자 정보 입력')
    expect(html).toMatch(/role="alert"[^>]*>사용하는 AI를 확인하지 못했습니다</)
    expect(html).toMatch(/<button type="button"[^>]*>다시 시도<\/button>/)
    expect(html).toMatch(/type="file"[^>]*disabled=""/)
    expect(html).toContain('<button type="submit">')
  })

  it('꺼져 있으면 비활성화 문구만 보이고 안내 두 줄과 파일 선택이 없다', () => {
    const html = render({ ai: { status: 'off' } })

    expect(html).toContain('AI로 지원자 정보 입력')
    expect(html).toContain(OFF)
    for (const guide of guides) expect(html).not.toContain(guide)
    expect(html).not.toContain('type="file"')
    expect(html).not.toContain('파일 선택')
    expect(html).not.toContain('role="alert"')
    expect(html).toContain('<button type="submit">')
  })

  it('다시 불러와 꺼져도 읽기 실패 안내는 남고, 같은 문구는 한 번만 보인다', () => {
    const failed = (error: string) =>
      render({ ai: { status: 'off' }, file: { name: 'a.pdf', provider: 'claude', status: 'failed', error } })

    const noKey = failed('이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요')
    expect(noKey).toMatch(/role="alert"[^>]*>이력서 읽기를 아직 쓸 수 없습니다/)
    expect(noKey).toContain(OFF)
    expect(noKey).not.toContain('type="file"')
    expect(failed(OFF).split(OFF)).toHaveLength(2)
  })

  it.each(providers)('%s가 읽는 동안에는 알림과 취소를 보여주고 저장을 막는다', (provider, name, other) => {
    const html = render({
      ai: { status: 'on', provider },
      reading: true,
      file: { name: 'resume.pdf', provider, status: 'reading' },
    })

    expect(html).toMatch(new RegExp(`role="status"[^>]*>${name}가 읽는 중\\.\\.\\.`))
    expect(html).not.toContain(other)
    expect(html).toMatch(/aria-label="이력서 읽기 취소"[^>]*>취소</)
    expect(html).toMatch(/<button type="submit" disabled="">등록/)
  })

  it.each(providers)('%s가 읽은 칸에는 출처와 이전 값을, 끝난 뒤에는 완료 안내를 글자로 보여준다', (provider, name, other) => {
    const found = { name: '새이름', email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider }
    const html = render({
      ai: { status: 'on', provider },
      file: { name: 'resume.pdf', provider, status: 'done' },
      readBy: provider,
      form: { ...emptyApplicantForm('2026-12-25'), name: '새이름', email: 'new@example.com', career_summary: '새 경력', desired_salary: '4500' },
      marks: {
        name: { previous: '' },
        email: { previous: 'old@example.com' },
        career_summary: { previous: '옛 경력' },
        desired_salary: { previous: '4500' },
      },
      resumeNotice: toResumeNotice(found),
    })

    expect(html).toContain(`${name}가 읽음`)
    expect(html).not.toContain(other)
    expect(html).toMatch(/<button[^>]*aria-label="이력서 빼기"[^>]*>✕<\/button>/)
    expect(html).toContain(`${name}가 이력서에서 읽음`)
    expect(html).toContain('이전 값: old@example.com')
    expect(html).toMatch(/<summary[^>]*>이전 값 보기<\/summary><p[^>]*>옛 경력</)
    // 처음이 비었거나 읽은 값과 같으면 이전 값을 숨긴다
    expect(html.match(/이전 값/g)).toHaveLength(2)
    expect(html).toMatch(new RegExp(`role="status"[^>]*>이름을 바꿨습니다\\.[^<]*${name}가 읽은 값이라`))
    expect(html).toContain('bg-blue-50')
    expect(html).toContain('<button type="submit">')
  })

  it('읽지 못한 이유를 파일 옆에 알리고, 저장하는 동안에는 고르거나 뺄 수 없다', () => {
    const file = { name: 'a.pdf', provider: 'gemini', status: 'failed', error: '안내' } as const

    expect(render({ file })).toMatch(/role="alert"[^>]*>안내</)
    const saving = render({ file, saving: true })
    expect(saving.match(/type="file"[^>]*disabled=""/g)).toHaveLength(1)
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
  const empty = { name: null, email: null, career_summary: null, desired_salary: null, invalid_fields: [], provider: 'gemini' as const }

  it('바꾼 칸, 찾지 못한 칸, 직접 확인할 칸을 알린다', () => {
    expect(toResumeNotice({ ...empty, name: 'A', career_summary: 'B', desired_salary: '1' })).toBe(
      '이름, 경력 요약, 희망 연봉을 바꿨습니다. 이메일은 찾지 못했습니다. Gemini가 읽은 값이라 틀릴 수 있으니 PDF와 비교한 뒤 저장해 주세요',
    )
    expect(toResumeNotice({ ...empty, provider: 'claude', name: 'A' })).toBe(
      '이름을 바꿨습니다. 이메일, 경력 요약, 희망 연봉은 찾지 못했습니다. Claude가 읽은 값이라 틀릴 수 있으니 PDF와 비교한 뒤 저장해 주세요',
    )
    expect(toResumeNotice({ ...empty, invalid_fields: ['desired_salary'] })).toBe(
      '이름, 이메일, 경력 요약은 찾지 못했습니다. 희망 연봉은 직접 확인해 주세요.',
    )
  })

  it('읽은 결과가 없거나 아무것도 찾지 못하면 알리지 않는다', () => {
    expect(toResumeNotice(null)).toBeNull()
    expect(toResumeNotice(empty)).toBeNull()
  })
})

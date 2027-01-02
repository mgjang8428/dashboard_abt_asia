import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { emptyApplicantForm, MAX_LENGTHS } from '../../../../../../src/model/recruit/applicantForm.ts'
import ApplicantEditDialog from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/ApplicantEditDialog.tsx'
import RegisterApplicantDialog from '../../../../../../src/pages/recruit/applicant/components/RegisterApplicant/components/RegisterApplicantDialog.tsx'
import ApplicantFormWindow from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/ApplicantFormWindow.tsx'
import { handleSkillEnter } from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/components/skillEnter.ts'
import { blockFileDrop } from '../../../../../../src/pages/recruit/applicant/components/ApplicantFormWindow/hooks/useBlockFileDrop.ts'
import { toResumeNotes, type ApplicantFormModel } from '../../../../../../src/pages/recruit/applicant/hooks/useApplicantForm.ts'
import type { Applicant } from '../../../../../../src/model/recruit/postingApi.ts'
import { useMediaQuery } from '../../../../../../src/pages/recruit/applicant/hooks/useMediaQuery.ts'

vi.mock('../../../../../../src/pages/recruit/applicant/hooks/useMediaQuery.ts', () => ({
  useMediaQuery: vi.fn(() => false),
}))

const empty = emptyApplicantForm('2026-12-25')

function render(state: Partial<ApplicantFormModel> = {}) {
  const model: ApplicantFormModel = {
    today: '2026-12-25',
    maxLengths: MAX_LENGTHS,
    form: empty,
    saving: false,
    error: null,
    confirming: null,
    done: false,
    ai: { status: 'on', provider: 'gemini' },
    file: null,
    readBy: null,
    marks: {},
    reading: false,
    resumeNotes: [],
    skills: [],
    skillDraft: '',
    dropError: null,
    previewFile: null,
    retryAi: () => {},
    pickFile: () => {},
    dropFiles: () => {},
    removeFile: () => {},
    typeSkill: () => {},
    commitSkill: () => {},
    removeSkill: () => {},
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
    <ApplicantFormWindow
      title="지원자 등록"
      postingTitle="패키지디자이너"
      discardTitle="등록 취소"
      submitLabel="등록"
      savingLabel="등록하는 중..."
      model={model}
      hasMemo
      onClose={() => {}}
    />,
  )
}

const box = '이력서 PDF를 여기에 끌어다 놓으세요'
const blue = 'border-blue-300 bg-blue-50'
const count = (html: string, text: string) => html.split(text).length - 1

describe('ApplicantFormWindow', () => {
  it('칸이 정한 순서로 나오고 필수 칸에 별표가 있다', () => {
    const html = renderToStaticMarkup(
      <RegisterApplicantDialog postingId="P-1" postingTitle="패키지디자이너" names={[]} onSave={async () => {}} onClose={() => {}} />,
    )
    const order = [
      '패키지디자이너', box, '이름 *', '전화번호 *', '이메일 *', '>스킬<', '경력 요약<textarea', '지원일 *',
      '희망 연봉 (만원)', '이력서 링크', '포트폴리오 링크', '한 줄 메모', '>취소<', '>등록<',
    ].map((text) => html.indexOf(text))

    expect(order.every((at) => at >= 0)).toBe(true)
    expect(order).toStrictEqual([...order].sort((a, b) => a - b))
    expect(html).toContain('aria-label="닫기"')
    expect(html).toContain('placeholder="예: 포토샵, 일본어"')
    for (const gone of ['직접 입력하기', '다음', '>만원<', 'AI는 실수할 수 있습니다']) expect(html).not.toContain(gone)
  })

  it('고르기 전에는 지금 AI의 이름이 보이고 파일을 고를 수 있다', () => {
    const html = render()

    expect(html).toContain('Gemini가 읽고 이름, 이메일, 경력 요약, 희망 연봉을 채워요')
    expect(html).not.toMatch(/type="file"[^>]*disabled/)
  })

  it('확인 중이거나 확인하지 못하면 파일 선택을 막고, 꺼져 있으면 안내만 보인다', () => {
    expect(render({ ai: { status: 'checking' } })).toMatch(/type="file"[^>]*disabled=""/)
    expect(render({ ai: { status: 'failed' } })).toContain('다시 시도')

    const off = render({ ai: { status: 'off' } })
    expect(off).toContain('AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요')
    expect(off).not.toContain('type="file"')
    expect(off).not.toContain(box)
  })

  it('알약마다 빼기가 있고, 알약이 있으면 예시 글이 없다', () => {
    const html = render({ skills: ['포토샵', '일본어'] })

    expect(html).toContain('aria-label="포토샵 빼기"')
    expect(html).toContain('aria-label="일본어 빼기"')
    expect(html).not.toContain('예: 포토샵')
  })

  it('파일을 고르면 점선 상자가 없어지고, 읽는 동안에는 등록을 막는다', () => {
    const html = render({ reading: true, file: { name: 'resume.pdf', provider: 'claude', status: 'reading' } })

    expect(html).not.toContain(box)
    expect(html).toContain('resume.pdf')
    expect(html).toContain('파일 바꾸기')
    expect(html).toContain('Claude가 읽는 중...')
    expect(html).toContain('aria-label="이력서 읽기 취소"')
    expect(html).toMatch(/<button type="submit" disabled="">등록/)
  })

  it('읽은 뒤에는 채운 칸만 파랗고 이전 값과 못 찾은 칸을 보여준다', () => {
    const html = render({
      file: { name: 'resume.pdf', provider: 'gemini', status: 'done' },
      readBy: 'gemini',
      form: { ...empty, name: '새이름' },
      marks: { name: { previous: '옛이름' } },
      resumeNotes: ['이메일은 찾지 못했습니다.'],
    })

    expect(count(html, blue)).toBe(1)
    expect(html).toContain('파란 칸은 Gemini가 이력서에서 읽은 값이에요. 맞는지 확인해 주세요.')
    expect(html).toContain('이메일은 찾지 못했습니다.')
    expect(html).toContain('<span class="sr-only">Gemini가 이력서에서 읽음</span>')
    expect(html).toContain('이전 값: 옛이름')
    expect(html).toContain('aria-label="이력서 빼기"')
  })

  it('보내지 않은 파일은 점선 상자에서 알리고, 읽기에 실패한 파일은 상자를 없앤 채 알린다', () => {
    const file = { name: 'a.pdf', provider: 'gemini', status: 'failed', error: '안내' } as const

    const rejected = render({ file: { ...file, rejected: true } })
    expect(rejected).toContain(box)
    expect(rejected).toMatch(/role="alert"[^>]*>안내</)
    const failed = render({ file })
    expect(failed).not.toContain(box)
    expect(failed).toMatch(/role="alert"[^>]*>안내</)
  })

  it('파일을 고른 뒤 AI가 꺼지면 안내를 보여주고 파일 바꾸기를 막는다', () => {
    const html = render({ ai: { status: 'off' }, file: { name: 'a.pdf', provider: 'gemini', status: 'done' } })

    expect(html).toContain('AI 기능이 비활성화되어 있습니다')
    expect(html).toMatch(/type="file"[^>]*disabled=""/)
  })
})

describe('ApplicantFormWindow 넓은 창과 크게 보기', () => {
  const previewFile = new File(['%PDF-1.4'], 'a.pdf', { type: 'application/pdf' })
  const picked = { file: { name: 'a.pdf', provider: 'gemini', status: 'reading' }, previewFile, reading: true } as const
  const preview = 'aria-label="이력서 미리보기"'

  it('넓은 화면에서 PDF를 고르면 창이 넓어지고 읽는 중에도 미리보기와 크게 보기가 있다', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true)
    const html = render({ ...picked, form: { ...empty, memo: '미리 적은 메모' } })

    expect(html).toContain('max-w-5xl')
    expect(html).toContain(preview)
    expect(html).toContain('이력서를 불러오는 중...')
    expect(html).toContain('>크게 보기</button>')
    expect(html).toContain('aria-label="이력서 파일 바꾸기"')
    expect(html).toContain('value="미리 적은 메모"')
    expect(html).not.toContain(box)
  })

  it('좁은 화면에서는 미리보기 없이 크게 보기만 있고, 저장 중에도 누를 수 있다', () => {
    vi.mocked(useMediaQuery).mockReturnValue(false)
    const html = render({ ...picked, saving: true })

    expect(html).not.toContain('max-w-5xl')
    expect(html).not.toContain(preview)
    expect(html).toMatch(/<button type="button" class="[^"]*">크게 보기<\/button>/)
  })

  it('거절한 파일은 넓히지 않고 크게 보기도 없다', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true)
    const file = { name: 'a.txt', provider: 'gemini', status: 'failed', error: '안내', rejected: true } as const
    const html = render({ file })

    expect(html).not.toContain('max-w-5xl')
    expect(html).not.toContain('크게 보기')
    expect(html).toContain(box)
  })
})

const OFF = 'AI 기능이 비활성화되어 있습니다. 내용을 직접 적어 주세요'

describe('ApplicantFormWindow AI 안내', () => {
  it('다시 불러와 꺼져도 읽기 실패 안내는 남고, 같은 문구는 한 번만 보인다', () => {
    const failed = (error: string) =>
      render({ ai: { status: 'off' }, file: { name: 'a.pdf', provider: 'claude', status: 'failed', error } })

    const noKey = failed('이력서 읽기를 아직 쓸 수 없습니다. 직접 적어 주세요')
    expect(noKey).toMatch(/role="alert"[^>]*>이력서 읽기를 아직 쓸 수 없습니다/)
    expect(noKey).toContain(OFF)
    expect(failed(OFF).split(OFF)).toHaveLength(2)
  })

  it('저장하는 동안에는 파일을 바꾸거나 뺄 수 없다', () => {
    const html = render({ saving: true, file: { name: 'a.pdf', provider: 'gemini', status: 'failed', error: '안내' } })

    expect(html).toMatch(/type="file"[^>]*disabled=""/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="이력서 빼기"/)
  })

  it('이전 값은 읽은 값과 다를 때만 보이고, 경력 요약은 눌러 펼친다', () => {
    const html = render({
      readBy: 'claude',
      form: { ...empty, name: '새이름', email: 'new@example.com', career_summary: '새 경력', desired_salary: '4500' },
      marks: {
        name: { previous: '' },
        email: { previous: 'old@example.com' },
        career_summary: { previous: '옛 경력' },
        desired_salary: { previous: '4500' },
      },
    })

    expect(html).toContain('이전 값: old@example.com')
    expect(html).toMatch(/<summary[^>]*>이전 값 보기<\/summary><p[^>]*>옛 경력</)
    expect(html.match(/이전 값/g)).toHaveLength(2)
  })
})

describe('ApplicantEditDialog', () => {
  const applicant: Applicant = {
    applicant_id: 1,
    name: '지원자A',
    stage: 'ONBOARDING',
    interview_round: 1,
    applied_on: '2026-12-01',
    career_summary: '',
    portfolio_link: '',
    resume_link: '',
    email: 'a@example.com',
    phone: '010-0000-0000',
    skills: ['포토샵', '일본어'],
  }
  const edit = (values: Partial<Applicant> = {}) =>
    renderToStaticMarkup(
      <ApplicantEditDialog applicant={{ ...applicant, ...values }} onSave={async () => {}} onClose={() => {}} />,
    )

  it('읽을 수 없는 지원일과 링크는 비워 두고 칸마다 알린다', () => {
    const html = edit({ applied_on: '12월 1일', resume_link: null, portfolio_link: null })

    expect(html.match(/시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다/g)).toHaveLength(3)
  })

  it('등록 창과 같은 순서의 칸에 지금 값과 스킬 알약이 있고, 메모 칸은 없으며 버튼은 저장이다', () => {
    const html = edit()
    const order = [
      '>정보 수정</h4>', box, '이름 *', '전화번호 *', '이메일 *', '>스킬<', '경력 요약<textarea', '지원일 *',
      '희망 연봉 (만원)', '이력서 링크', '포트폴리오 링크', '>취소<', '>저장<',
    ].map((text) => html.indexOf(text))

    expect(order.every((at) => at >= 0)).toBe(true)
    expect(order).toStrictEqual([...order].sort((a, b) => a - b))
    expect(html).toContain('value="지원자A"')
    expect(html).toContain('aria-label="포토샵 빼기"')
    expect(html).toContain('aria-label="일본어 빼기"')
    expect(html).not.toContain('한 줄 메모')
    expect(html).not.toContain('시트의 값을 읽을 수 없습니다')
  })
})

describe('toResumeNotes', () => {
  it('찾지 못한 칸과 직접 확인할 칸만 알린다', () => {
    const result = { name: 'A', email: null, career_summary: 'B', desired_salary: null, invalid_fields: ['desired_salary'], provider: 'gemini' as const }

    expect(toResumeNotes(result)).toStrictEqual(['이메일은 찾지 못했습니다.', '희망 연봉은 직접 확인해 주세요.'])
    expect(toResumeNotes(null)).toStrictEqual([])
  })
})

describe('handleSkillEnter', () => {
  it.each([
    ['Enter', false, 1, 1],
    ['Enter', true, 1, 0],
    ['a', false, 0, 0],
  ])('%s, 조합 중 %s', (key, isComposing, prevented, committed) => {
    const preventDefault = vi.fn()
    const commit = vi.fn()

    handleSkillEnter({ key, nativeEvent: { isComposing }, preventDefault }, commit)

    expect(preventDefault).toHaveBeenCalledTimes(prevented)
    expect(commit).toHaveBeenCalledTimes(committed)
  })
})

describe('blockFileDrop', () => {
  const event = (type: string, types: string[], defaultPrevented = false) => ({
    type,
    defaultPrevented,
    preventDefault: vi.fn(),
    dataTransfer: { types, dropEffect: 'copy' } as unknown as DataTransfer,
  })

  it('상자 밖의 파일은 놓을 수 없게 하고 브라우저가 열지 않게 한다', () => {
    const over = event('dragover', ['Files'])
    const drop = event('drop', ['Files'])
    blockFileDrop(over)
    blockFileDrop(drop)

    expect(over.dataTransfer.dropEffect).toBe('none')
    expect(over.preventDefault).toHaveBeenCalled()
    expect(drop.preventDefault).toHaveBeenCalled()
  })

  it('상자가 받은 파일과 글자 끌기는 그대로 둔다', () => {
    const accepted = event('dragover', ['Files'], true)
    const text = event('dragover', ['text/plain'])
    blockFileDrop(accepted)
    blockFileDrop(text)

    expect(accepted.dataTransfer.dropEffect).toBe('copy')
    expect(text.preventDefault).not.toHaveBeenCalled()
  })
})

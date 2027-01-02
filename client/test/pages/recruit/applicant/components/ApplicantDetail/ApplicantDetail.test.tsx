import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Applicant } from '../../../../../../src/model/recruit/postingApi.ts'
import ApplicantDetail from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/ApplicantDetail.tsx'
import ApplicantEditDialog from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/ApplicantEditDialog.tsx'
import StagePopup from '../../../../../../src/pages/recruit/applicant/components/ApplicantDetail/components/StagePopup.tsx'
import type { RecruitState } from '../../../../../../src/store/recruit/recruitStore.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const auth = vi.hoisted(() => ({ me: { is_admin: false } }))
const recruit = vi.hoisted(() => ({ state: {} as object }))
vi.mock('../../../../../../src/store/auth/authStore.ts', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
vi.mock('../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'ONBOARDING',
  interview_round: 1,
  applied_on: '2026-12-01',
  career_summary: '<b>경력</b>',
  portfolio_link: null,
  resume_link: 'https://example.com/resume',
}

interface Options {
  /** 관리자만 옮기고 고칠 수 있다. */
  admin?: boolean
  saving?: boolean
  memoDraft?: string
  memoError?: string
  deleteError?: string
  /** 펼친 공고의 직무. */
  job?: string
}

/** 그 지원자를 고른 상태로 만든다. */
function select(source: Applicant, { admin = false, saving, memoDraft, memoError, deleteError, job = '' }: Options = {}) {
  const state: Partial<RecruitState> = {
    expandedId: 'A',
    boards: { A: { posting: { posting_id: 'A', title: '공고', status: '진행', link: null, job }, interviewer_count: 0, applicants: [source] } },
    selectedId: source.applicant_id,
    pendingMoves: {},
    savingIds: saving ? [source.applicant_id] : [],
    memoDrafts: memoDraft === undefined ? {} : { [source.applicant_id]: memoDraft },
    memoErrors: memoError === undefined ? {} : { [source.applicant_id]: memoError },
    deleteErrors: deleteError === undefined ? {} : { [source.applicant_id]: deleteError },
  }
  auth.me = { is_admin: admin }
  recruit.state = state
}

const render = (source: Applicant, options?: Options) => {
  select(source, options)
  return renderToStaticMarkup(<ApplicantDetail />)
}

describe('ApplicantDetail', () => {
  it('지원자마다 key가 달라 다른 지원자를 고르면 하위 상태가 처음으로 돌아간다', () => {
    const keys: (string | null | undefined)[] = []
    function Probe() {
      keys.push(ApplicantDetail()?.key)
      return null
    }

    for (const applicant_id of [1, 2]) {
      select({ ...applicant, applicant_id })
      renderToStaticMarkup(<Probe />)
    }

    expect(keys).toEqual(['1', '2'])
  })

  it('응답에 없는 값은 이름표도 만들지 않는다', () => {
    const html = render(applicant)

    expect(html).not.toContain('일째')
    expect(html).not.toContain('희망 연봉')
    expect(html).not.toContain('메모')
    expect(html).not.toContain('이메일')
    expect(html).not.toContain('전화번호')
  })

  it('관리자에게 온 이메일을 보여주고, 희망 연봉은 만원으로 보여준다', () => {
    const html = render({ ...applicant, email: 'a@example.com', desired_salary: '4500' })

    expect(html).toMatch(/이메일<\/dt><dd[^>]*>a@example.com<\/dd>/)
    expect(html).toMatch(/희망 연봉<\/dt><dd[^>]*>4,500만원<\/dd>/)
  })

  it('관리자에게 온 전화번호를 보여주고, 비었으면 "없음"이다', () => {
    expect(render({ ...applicant, phone: '010-0000-0000' })).toMatch(/전화번호<\/dt><dd[^>]*>010-0000-0000<\/dd>/)
    expect(render({ ...applicant, phone: '' })).toMatch(/전화번호<\/dt><dd[^>]*>없음<\/dd>/)
  })

  it('스킬은 누구에게나 보이고, 없으면 "없음"이며, 받지 못하면 줄이 없다', () => {
    const html = render({ ...applicant, skills: ['포토샵', '일본어'] })

    expect(html).toMatch(/스킬<\/dt>.*>포토샵<\/span>.*>일본어<\/span>/)
    expect(render({ ...applicant, skills: [] })).toMatch(/스킬<\/dt><dd[^>]*>없음<\/dd>/)
    expect(render(applicant)).not.toContain('스킬')
  })

  it('항목은 스킬, 경력, 지원일, 이메일, 전화번호, 희망 연봉, 서류 순서다', () => {
    const source = { ...applicant, skills: [], desired_salary: '4500', email: 'a@example.com', phone: '010-0000-0000' }
    const html = render(source, { admin: true })

    expect([...html.matchAll(/<\/svg>([^<]+)<\/dt>/g)].map(([, label]) => label)).toEqual([
      '스킬',
      '경력',
      '지원일',
      '이메일',
      '전화번호',
      '희망 연봉',
      '서류',
    ])
    expect(html).not.toContain('관리자만 보여요')
  })

  it('면접관이 받는 값으로 그리면 이메일, 전화번호, 재추천 줄이 없다', () => {
    const html = render({ ...applicant, skills: ['포토샵'] })

    for (const text of ['이메일', '전화번호', '재추천', '이전 지원', '이전 기록 보기', '관리자만 보여요']) {
      expect(html).not.toContain(text)
    }
  })

  describe('재추천 줄', () => {
    const recommended: Applicant = { ...applicant, stage: 'DOCUMENT', email: '', source_applicant_id: 12 }
    const before = { posting_id: 'B', title: '공고 B', status: '마감', link: null }

    /** 원래 카드가 그 값인 공고 B의 보드를 함께 받은 상태로 그린다. */
    function renderWith(source: Partial<Applicant> | null, loaded = true) {
      select(recommended, { admin: true })
      const state = recruit.state as RecruitState
      const postings = [...Object.values(state.boards).map((item) => item.posting), before].map((item) => ({
        ...item,
        can_view_applicants: true,
      }))
      const applicants = source ? [{ ...applicant, applicant_id: 12, ...source }] : []
      recruit.state = {
        ...state,
        postings,
        boards: loaded ? { ...state.boards, B: { posting: before, interviewer_count: 0, applicants } } : state.boards,
      }
      return renderToStaticMarkup(<ApplicantDetail />)
    }

    /** 재추천 줄의 글. */
    const line = (html: string) => /<p[^>]*>(재추천.*?)<\/p>/.exec(html)?.[1].replace(/<[^>]+>/g, '')

    it('공고 이름, 불합격한 날, "이전 기록 보기"를 구분선 위에 보여준다', () => {
      const html = renderWith({ stage: 'REJECTED', days_in_stage: 0 })

      expect(line(html)).toMatch(/^재추천 · 공고 B에서 \d{1,2}\/\d{1,2} 불합격 이전 기록 보기$/)
      expect(html).toContain('이전 기록 보기</button>')
      expect(html.indexOf('재추천')).toBeLessThan(html.indexOf('<dl'))
    })

    it('원래 카드가 불합격이 아니면 지금 단계를 보여준다', () => {
      const html = renderWith({ stage: 'INTERVIEW_REQUEST' })

      expect(line(html)).toBe('재추천 · 공고 B에서 지금 면접 요청 이전 기록 보기')
    })

    it('원래 카드가 없으면 찾을 수 없다는 글만 있고 버튼이 없다', () => {
      const html = renderWith(null)

      expect(line(html)).toBe('재추천 · 이전 지원 정보를 찾을 수 없어요')
      expect(html).not.toContain('이전 기록 보기')
    })

    it('받는 중이면 불러오는 중이라는 글만 있고 버튼이 없다', () => {
      const html = renderWith(null, false)

      expect(line(html)).toBe('재추천 · 불러오는 중')
      expect(html).not.toContain('이전 기록 보기')
    })

    it('번호가 null이거나 필드가 없으면 줄이 없다', () => {
      for (const source_applicant_id of [null, undefined]) {
        const html = render({ ...recommended, source_applicant_id }, { admin: true })

        expect(html).not.toContain('재추천')
        expect(html).not.toContain('이전 기록 보기')
      }
    })
  })

  it('옮길 수 있는 사람에게만 단계 칩이 버튼이다', () => {
    const viewer = render(applicant)

    expect(viewer).toContain('입사 프로세스</span>')
    expect(viewer).not.toContain('<button')

    const html = render(applicant, { admin: true })

    expect(html).toMatch(/<button type="button" aria-expanded="false" aria-haspopup="dialog"[^>]*>입사 프로세스 /)
    expect(html).not.toContain('type="radio"')
  })

  it('옮기는 창은 라디오 5개이고 불합격만 구분선 아래에 두며, 지금 단계면 옮기기를 막는다', () => {
    const html = renderToStaticMarkup(<StagePopup stage="ONBOARDING" onMove={() => {}} onCancel={() => {}} />)
    const [above, below] = html.split('border-t border-gray-200 pt-1')

    expect(html.match(/type="radio"/g)).toHaveLength(5)
    expect([...above.matchAll(/value="([A-Z_]+)"/g)].map(([, value]) => value)).toEqual([
      'DOCUMENT',
      'INTERVIEW_REQUEST',
      'INTERVIEW_DONE',
      'ONBOARDING',
    ])
    expect(below.match(/type="radio"/g)).toHaveLength(1)
    expect(below).toContain('불합격')
    expect(html.match(/>지금</g)).toHaveLength(1)
    expect(html).toMatch(/checked="" value="ONBOARDING"\/><span[^>]*>입사 프로세스<\/span><span[^>]*>지금</)
    expect(html).toMatch(/<button type="submit" disabled="">옮기기<\/button>/)
  })

  it('며칠째 칩은 오래 멈췄을 때만 주황이고, 값이 응답에 없으면 없다', () => {
    const changed = (changes: Partial<Applicant>) => render({ ...applicant, ...changes })

    expect(changed({ days_in_stage: 4, is_overdue: true })).toMatch(/bg-orange-100[^>]*>4일째</)
    expect(changed({ days_in_stage: 4, is_overdue: false })).toMatch(/bg-gray-100[^>]*>4일째</)
    expect(changed({ days_in_stage: null, is_overdue: false })).toMatch(/bg-gray-100[^>]*>날짜 없음</)
    expect(changed({})).not.toContain('일째')
  })

  it('차수는 면접요청과 면접완료에서만 보여준다', () => {
    const staged = (stage: Applicant['stage']) => render({ ...applicant, stage })

    expect(staged('INTERVIEW_DONE')).toContain('1차')
    expect(staged('ONBOARDING')).not.toContain('1차')
  })

  it('값이 비어 있으면 "없음"으로, 글은 일반 텍스트로 보여준다', () => {
    const html = render({ ...applicant, desired_salary: '' })

    expect(html).toMatch(/희망 연봉<\/dt><dd[^>]*>없음<\/dd>/)
    expect(html).toContain('&lt;b&gt;경력&lt;/b&gt;')
  })

  it('공고에 직무가 있으면 첫 줄이 "직무"이고 다음이 "경력"이다', () => {
    const html = render(applicant, { job: '직무A' })

    expect([...html.matchAll(/<\/svg>([^<]*)<\/dt>/g)].map(([, label]) => label).slice(0, 2)).toEqual(['직무', '경력'])
    expect(html).toMatch(/직무<\/dt><dd[^>]*>직무A<\/dd>/)
  })

  it('직무가 비어 있으면 줄이 없고, 다른 빈 값은 "없음"이다', () => {
    const html = render({ ...applicant, career_summary: '' }, { job: '' })

    expect(html).not.toContain('직무')
    expect(html).toMatch(/경력<\/dt><dd[^>]*>없음<\/dd>/)
  })

  it('서류는 "이력서"와 "포트폴리오"를 새 탭 링크로 보여준다', () => {
    const html = render({ ...applicant, portfolio_link: 'https://example.com/portfolio' })

    expect(html).toMatch(/href="https:\/\/example\.com\/resume" target="_blank" rel="noopener noreferrer"[^>]*>.*?이력서<\/a>/)
    expect(html).toMatch(/href="https:\/\/example\.com\/portfolio" target="_blank"[^>]*>.*?포트폴리오<\/a>/)
  })

  it('열 수 있는 서류만 보여주고, 하나도 없으면 "없음"이다', () => {
    const changed = (changes: Partial<Applicant>) => render({ ...applicant, ...changes })

    expect(changed({})).not.toContain('포트폴리오')
    for (const resume_link of [null, '', undefined]) {
      const html = changed({ resume_link, portfolio_link: null })

      expect(html).toMatch(/서류<\/dt><dd[^>]*>없음<\/dd>/)
      expect(html).not.toContain('<a ')
    }
  })

  it('고칠 수 있는 사람에게만 정보 수정, 삭제, 글로 된 메모를 보여준다', () => {
    const source = { ...applicant, memo: '한 줄 메모', memo_updated_at: '2026-12-23T15:30:00Z' }
    const viewer = render(source)

    for (const text of ['정보 수정', '메모', '<input', '삭제', '<button']) {
      expect(viewer).not.toContain(text)
    }

    const html = render(source, { admin: true })

    expect(html).toContain('정보 수정</button>')
    expect(html).toContain('삭제</button>')
    expect(html).toContain('수정</button>')
    expect(html).toContain('한 줄 메모</p>')
    expect(html).toContain('12/24 수정</p>')
    expect(html).not.toContain('<input')
  })

  it('메모가 없으면 "메모가 없습니다"이고 날짜를 보여주지 않는다', () => {
    const html = render({ ...applicant, memo: '', memo_updated_at: '2026-12-24T10:00:00+09:00' }, { admin: true })

    expect(html).toContain('메모가 없습니다')
    expect(html).not.toContain('12/24')
  })

  it('저장하는 동안에는 단계 칩, 정보 수정, 삭제, 메모를 모두 막는다', () => {
    for (const memoDraft of [undefined, '새 메모']) {
      const html = render({ ...applicant, memo: '' }, { admin: true, saving: true, memoDraft })

      expect(html.match(/<(button|input)[^>]*>/g)!.every((tag) => tag.includes('disabled=""'))).toBe(true)
    }
  })

  it('메모를 저장하지 못하면 적은 값과 이유를 보여준다', () => {
    const options = { admin: true, memoDraft: '새 메모', memoError: '다른 사람이 먼저 바꿨습니다' }
    const html = render({ ...applicant, memo: '' }, options)

    expect(html).toMatch(/<input[^>]*maxLength="200"[^>]*value="새 메모"/)
    expect(html).toContain('다른 사람이 먼저 바꿨습니다')
    expect(html).toContain('취소</button>')
    expect(html).toMatch(/<button type="submit">저장<\/button>/)
  })

  it('정보 수정 창은 지금 값을 채우고, 메모 칸이 없으며, 공고 이름과 읽을 수 없는 칸을 알린다', () => {
    recruit.state = { expandedId: 'P-1', boards: { 'P-1': { posting: { title: '패키지디자이너' } } } }
    const source = { ...applicant, applied_on: '12월 1일', resume_link: null, portfolio_link: 'https://example.com/p' }
    const html = renderToStaticMarkup(
      <ApplicantEditDialog applicant={source} onSave={async () => {}} onClose={() => {}} />,
    )

    expect(html).toContain('value="지원자A"')
    expect(html).toContain('value="https://example.com/p"')
    expect(html).not.toContain('한 줄 메모')
    expect(html).toContain('패키지디자이너</p>')
    expect(html).toContain('noValidate=""')
    expect(html.match(/시트의 값을 읽을 수 없습니다. 비워 두면 그대로 둡니다/g)).toHaveLength(2)
  })

  it('삭제하지 못한 이유를 보여준다', () => {
    expect(render(applicant, { admin: true, deleteError: '지원자가 없습니다' })).toContain('지원자가 없습니다')
  })
})

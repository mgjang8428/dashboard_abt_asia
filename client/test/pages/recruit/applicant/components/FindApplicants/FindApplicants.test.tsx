import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Applicant, Board } from '../../../../../../src/model/recruit/postingApi.ts'
import FindApplicants from '../../../../../../src/pages/recruit/applicant/components/FindApplicants/FindApplicants.tsx'
import type { RecruitState } from '../../../../../../src/store/recruit/recruitStore.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const recruit = vi.hoisted(() => ({ state: {} as object }))
const screen = vi.hoisted(() => ({ wide: false }))
vi.mock('../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))
vi.mock('../../../../../../src/pages/recruit/applicant/components/FindApplicants/hooks/useWideScreen.ts', () => ({
  useWideScreen: () => screen.wide,
}))

const posting = (posting_id: string) => ({
  posting_id,
  title: `공고 ${posting_id}`,
  status: '진행',
  link: null,
  can_view_applicants: true,
})

const rejected: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'REJECTED',
  interview_round: 0,
  applied_on: '2026-12-01',
  career_summary: '',
  portfolio_link: null,
  days_in_stage: null,
  skills: ['일본어', '포토샵'],
}

const added: Applicant = { ...rejected, applicant_id: 40, stage: 'DOCUMENT', days_in_stage: 0, source_applicant_id: 1 }

const board = (posting_id: string, ...applicants: Applicant[]): Board => ({
  posting: posting(posting_id),
  interviewer_count: 0,
  applicants,
})

function render(boards: Record<string, Board>, changes: Partial<RecruitState> = {}) {
  const state: Partial<RecruitState> = {
    postings: [posting('NEW'), posting('A')],
    boards,
    recommending: false,
    pendingMoves: {},
    savingIds: [],
    deleteErrors: {},
    ...changes,
  }
  recruit.state = state
  return renderToStaticMarkup(<FindApplicants postingId="NEW" onClose={() => {}} />)
}

const CANCEL = />취소<\/button>/

describe('FindApplicants', () => {
  beforeEach(() => {
    screen.wide = false
  })

  it('넓은 화면에서는 패널, 좁은 화면에서는 창이다', () => {
    const boards = { NEW: board('NEW'), A: board('A', rejected) }

    expect(render(boards)).toMatch(/^<dialog /)
    screen.wide = true
    expect(render(boards)).toMatch(/^<aside /)
    expect(render(boards)).not.toContain('<dialog')
  })

  it('지난 불합격자의 공고, 스킬, 추가 버튼과 스킬 버튼을 보여준다', () => {
    const html = render({ NEW: board('NEW'), A: board('A', rejected) })

    expect(html).toContain('1명')
    expect(html).toContain('공고 A · 불합격')
    expect(html).toContain('이 공고에 추가</button>')
    expect(html).toContain('placeholder="예: 포토샵, 일본어"')
    expect(html).toMatch(/aria-pressed="false"[^>]*>일본어<\/button>/)
    expect(html).toMatch(/bg-gray-100 text-gray-700">포토샵</)
    expect(html).not.toContain('추가됨')
  })

  it('서버가 스킬을 보내지 않아도 보여준다', () => {
    const html = render({ NEW: board('NEW'), A: board('A', { ...rejected, skills: undefined }) })

    expect(html).toContain('지원자A')
    expect(html).not.toContain('aria-pressed')
  })

  it('추가한 카드가 서류 접수에 있으면 "추가됨"과 "취소"다', () => {
    const html = render({ NEW: board('NEW', added), A: board('A', rejected) })

    expect(html).toContain('추가됨')
    expect(html).toMatch(CANCEL)
    expect(html).not.toContain('이 공고에 추가')
  })

  it('추가한 카드를 옮겼거나 옮기는 중이면 "추가됨"만 있다', () => {
    const moved = render({ NEW: board('NEW', { ...added, stage: 'INTERVIEW_REQUEST' }), A: board('A', rejected) })
    const moving = render(
      { NEW: board('NEW', added), A: board('A', rejected) },
      { pendingMoves: { 40: 'INTERVIEW_REQUEST' } },
    )

    for (const html of [moved, moving]) {
      expect(html).toContain('추가됨')
      expect(html).not.toMatch(CANCEL)
    }
  })

  it('취소하지 못한 이유를 그 사람 아래에 보여주고, 저장 중이면 취소를 막는다', () => {
    const boards = { NEW: board('NEW', added), A: board('A', rejected) }

    expect(render(boards, { deleteErrors: { 40: '다른 사람이 먼저 바꿨습니다' } })).toMatch(
      /role="alert"[^>]*>다른 사람이 먼저 바꿨습니다</,
    )
    expect(render(boards, { savingIds: [40] })).toMatch(/<button type="button" disabled=""[^>]*>취소<\/button>/)
  })

  it('추가하는 동안에는 추가와 취소 버튼을 막는다', () => {
    const other = { ...rejected, applicant_id: 2, name: '지원자B' }
    const html = render({ NEW: board('NEW', added), A: board('A', rejected, other) }, { recommending: true })

    expect(html).toMatch(/<button type="button" disabled=""[^>]*>취소<\/button>/)
    expect(html).toMatch(/<button type="button" disabled=""[^>]*>이 공고에 추가<\/button>/)
  })

  it('고르지 않았는데 없으면 "지난 지원자가 없어요"다', () => {
    expect(render({ NEW: board('NEW'), A: board('A') })).toContain('지난 지원자가 없어요')
  })

  it('보드를 다 받지 못했으면 결과 대신 "불러오는 중"이다', () => {
    const html = render({ A: board('A', rejected) })

    expect(html).toContain('불러오는 중')
    expect(html).not.toContain('지원자A')
    expect(html).not.toContain('지난 지원자가 없어요')
  })
})

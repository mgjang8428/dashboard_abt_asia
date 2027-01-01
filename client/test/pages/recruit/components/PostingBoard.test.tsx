import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Applicant, Board, PostingListItem } from '../../../../src/model/recruit/postingApi.ts'
import PostingBoard from '../../../../src/pages/recruit/components/PostingBoard.tsx'
import { toPostingRow } from '../../../../src/pages/recruit/hooks/boardDisplay.ts'
import type { RecruitState } from '../../../../src/store/recruit/recruitStore.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const auth = vi.hoisted(() => ({ me: { is_admin: false } }))
const recruit = vi.hoisted(() => ({ state: {} as object }))
// 끄는 중의 화면을 보려고 끌기 상태와 놓을 자리의 표시를 가짜로 바꾼다
const drag = vi.hoisted(() => ({ from: null as string | null }))
vi.mock('../../../../src/pages/recruit/applicant/components/BoardCards/hooks/useCardDrag.ts', () => ({
  useCardDrag: () => ({
    from: drag.from,
    over: null,
    source: () => ({}),
    target: (stage: string) => ({ 'data-drop': stage }),
  }),
}))
vi.mock('../../../../src/store/auth/authStore.ts', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
vi.mock('../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

const posting: PostingListItem = {
  posting_id: 'A',
  title: '공고 A',
  status: '진행',
  link: null,
  job: '',
  can_view_applicants: true,
}

const applicant: Applicant = {
  applicant_id: 1,
  name: '지원자A',
  stage: 'DOCUMENT',
  interview_round: 1,
  applied_on: '2026-12-01',
  career_summary: '경력',
  portfolio_link: null,
  memo: '한 줄 메모',
}

const board: Board = { posting, interviewer_count: 0, applicants: [applicant] }

/** 지원자 한 명의 보드를 받아 그 지원자를 고른 상태. */
function setState(changes: Partial<RecruitState> = {}) {
  const state: Partial<RecruitState> = {
    postings: [posting],
    bodyOpen: false,
    bodyState: 'idle',
    bodyError: null,
    bodyHtml: null,
    expandedId: 'A',
    boards: { A: board },
    boardFailures: {},
    selectedId: 1,
    pendingMoves: {},
    moveError: null,
    savingIds: [],
    memoDrafts: {},
    memoErrors: {},
    deleteErrors: {},
    savingInvitation: false,
    ...changes,
  }
  recruit.state = state
}

const render = (isAdmin: boolean, source: PostingListItem = posting) => {
  auth.me = { is_admin: isAdmin }
  return renderToStaticMarkup(<PostingBoard posting={toPostingRow(source)} />)
}

/** 상세 패널부터 끝까지. 상세 패널이 없으면 빈 문자열. */
const detailOf = (html: string) => html.match(/<section aria-label="지원자 상세".*$/)?.[0] ?? ''

describe('PostingBoard', () => {
  beforeEach(() => {
    drag.from = null
    setState()
  })

  it('보드는 5칸이고, 끄는 동안에도 놓을 자리는 5칸뿐이며 불합격 칸에 놓을 수 있다', () => {
    drag.from = 'DOCUMENT'
    const html = render(true)

    expect([...html.matchAll(/<section aria-label="([^"]+)" data-drop/g)].map(([, label]) => label)).toEqual([
      '불합격',
      '서류 접수',
      '면접 요청',
      '면접 완료',
      '입사 프로세스',
    ])
    expect([...html.matchAll(/data-drop="([^"]+)"/g)].map(([, stage]) => stage)).toEqual([
      'REJECTED',
      'DOCUMENT',
      'INTERVIEW_REQUEST',
      'INTERVIEW_DONE',
      'ONBOARDING',
    ])
    expect(html).not.toContain('보류')
  })

  it('칸 머리는 칸 이름 옆에 인원 수를 쓰고 설명은 아래 줄에 둔다', () => {
    const html = render(true)

    expect(html).toMatch(/<h5[^>]*>서류 접수 <span[^>]*>1<\/span><\/h5><p[^>]*>관리자 차례<\/p>/)
    expect(html).toMatch(/<h5[^>]*>불합격 <span[^>]*>0<\/span><\/h5><p[^>]*>전형 종료<\/p>/)
  })

  it('관리자가 아니면 상세 패널에 정보 수정, 메모, 삭제, 단계 칩 버튼이 없다', () => {
    const viewer = detailOf(render(false))

    expect(viewer).toContain('aria-label="지원자 상세"')
    for (const text of ['정보 수정', '삭제', '메모', 'aria-haspopup="dialog"']) {
      expect(viewer).not.toContain(text)
    }

    const admin = detailOf(render(true))
    for (const text of ['정보 수정', '삭제', '메모', 'aria-haspopup="dialog"']) {
      expect(admin).toContain(text)
    }
  })

  it('지원자 등록과 면접관 초대는 관리자에게만 있고, 마감 공고에는 초대만 있다', () => {
    const closed = { ...posting, status: '마감' }

    expect(render(true)).toContain('+ 지원자 등록')
    expect(render(true)).toContain('+ 면접관 초대')
    expect(render(true, closed)).not.toContain('+ 지원자 등록')
    expect(render(true, closed)).toContain('+ 면접관 초대')
    for (const source of [posting, closed]) {
      expect(render(false, source)).not.toContain('+ 지원자 등록')
      expect(render(false, source)).not.toContain('+ 면접관 초대')
    }
  })

  it('어느 권한이든 인원 수만 보여주고 0명이면 없다. 이름과 ✕는 없다', () => {
    expect(render(true)).not.toContain('면접관 0명')
    expect(render(false)).not.toContain('명</span>')

    const invitations = [{ invitation_id: 1, name: '면접관A', email: 'a@example.com' }]
    setState({ boards: { A: { ...board, interviewer_count: 2, invitations } } })
    for (const html of [render(true), render(false)]) {
      expect(html).toContain('면접관 2명')
      for (const text of ['면접관A', 'a@example.com', '✕', '초대 취소']) {
        expect(html).not.toContain(text)
      }
    }
  })

  it('지난 지원자 찾기는 관리자에게만 있고 마감 공고에는 없으며, 지원자 등록 왼쪽이다', () => {
    const html = render(true)

    expect(html.indexOf('지난 지원자 찾기')).toBeGreaterThan(-1)
    expect(html.indexOf('지난 지원자 찾기')).toBeLessThan(html.indexOf('+ 지원자 등록'))
    expect(render(true, { ...posting, status: '마감' })).not.toContain('지난 지원자 찾기')
    expect(render(false)).not.toContain('지난 지원자 찾기')
  })

  it('재추천이면 카드에 "재추천"이 있고 공고 이름은 없다', () => {
    const cardWith = (source_applicant_id: number | null | undefined) => {
      setState({
        boards: { A: { ...board, applicants: [{ ...applicant, days_in_stage: 0, source_applicant_id }] } },
        selectedId: null,
      })
      return render(true)
    }

    expect(cardWith(12)).toContain('재추천')
    expect(cardWith(12)).not.toContain('에서 ·')
    for (const none of [null, undefined]) expect(cardWith(none)).not.toContain('재추천')
  })

  it('윗줄은 공고 내용, 면접관 초대, 인원 수, 지원자 등록 순서이고 공고 보기가 없다', () => {
    const linked = { ...posting, link: 'https://example.com/a' }
    setState({ postings: [linked], boards: { A: { ...board, interviewer_count: 2 } } })
    const html = render(true, linked)
    const places = ['공고 내용', '+ 면접관 초대', '면접관 2명', '+ 지원자 등록'].map((text) =>
      html.indexOf(text),
    )

    expect(places.every((place) => place >= 0)).toBe(true)
    expect(places).toEqual([...places].sort((a, b) => a - b))
    expect(html).not.toContain('공고 보기')
  })

  it('고른 지원자가 없으면 상세 패널을 그리지 않는다', () => {
    for (const selectedId of [null, 99]) {
      setState({ selectedId })
      const html = render(true)

      expect(html).toContain('지원자A')
      expect(html).not.toContain('지원자 상세')
    }
  })

  it('받아 둔 보드가 있으면 새로 받지 못해도 보드를 두고 안내 한 줄을 보여준다', () => {
    const message = '최신 내용을 불러오지 못했어요. 새로고침해 주세요'
    expect(render(true)).not.toContain(message)

    setState({ boardFailures: { A: { state: 'error', message: '실패' } } })
    expect(render(true)).toContain(message)
    expect(render(true)).toContain('지원자A')
  })

  it('받아 둔 보드가 없으면 받는 중이거나 이유를 보여준다', () => {
    setState({ boards: {} })
    expect(render(true)).toContain('불러오는 중')

    setState({ boards: {}, boardFailures: { A: { state: 'forbidden', message: '권한이 없습니다' } } })
    expect(render(true)).toContain('권한이 없습니다')
    expect(render(true)).not.toContain('다시 시도')
  })

  it('저장 중인 이동은 카드와 상세 패널에 함께 반영한다', () => {
    setState({ pendingMoves: { 1: 'ONBOARDING' } })
    const html = render(true)
    const column = (label: string) => html.match(new RegExp(`<section aria-label="${label}".*?</section>`))![0]

    expect(column('입사 프로세스')).toContain('지원자A')
    expect(column('입사 프로세스')).toContain('저장 중...')
    expect(column('서류 접수')).not.toContain('지원자A')
    expect(detailOf(html)).toMatch(/<button[^>]*disabled=""[^>]*aria-haspopup="dialog"[^>]*>입사 프로세스 /)
  })
})

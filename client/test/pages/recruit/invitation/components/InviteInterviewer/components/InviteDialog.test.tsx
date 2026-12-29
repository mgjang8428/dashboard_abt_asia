import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InviteDialog from '../../../../../../../src/pages/recruit/invitation/components/InviteInterviewer/components/InviteDialog.tsx'
import {
  toInterviewerRow,
  toNoticeView,
  useInvite,
} from '../../../../../../../src/pages/recruit/invitation/components/InviteInterviewer/hooks/useInvite.ts'

// 화면은 상태만 바꿔 그린다
vi.mock(
  '../../../../../../../src/pages/recruit/invitation/components/InviteInterviewer/hooks/useInvite.ts',
  async (original) => ({ ...(await original<object>()), useInvite: vi.fn() }),
)

const rows = [
  toInterviewerRow({ invitation_id: 1, name: '면접관A', email: 'a@example.com' }),
  toInterviewerRow({ invitation_id: 2, name: '', email: 'b@example.com' }),
]

function render(state: Partial<ReturnType<typeof useInvite>> = {}) {
  vi.mocked(useInvite).mockReturnValue({
    title: '공고 A',
    rows,
    saving: false,
    email: '',
    canSubmit: false,
    matches: [],
    highlighted: null,
    waiting: false,
    loadFailed: false,
    notice: null,
    error: null,
    asking: null,
    cancelError: null,
    ...state,
  } as ReturnType<typeof useInvite>)
  return renderToStaticMarkup(<InviteDialog postingId="P-1" onClose={() => {}} />)
}

const count = (html: string, value: string) => html.split(value).length - 1

describe('InviteDialog', () => {
  beforeEach(() => {
    vi.mocked(useInvite).mockReset()
  })

  it('제목, 공고명, 입력 칸, 초대된 사람을 보여주고 빈 입력에서는 초대를 막는다', () => {
    const html = render()

    for (const text of ['면접관 초대', '공고 A', '구글 이메일 입력', 'aria-label="닫기"', '초대된 면접관 2명']) {
      expect(html).toContain(text)
    }
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>초대<\/button>/)
  })

  it('성명이 비면 이메일을 한 번만, 계정이 없으면 "계정 없음"을 보여준다', () => {
    expect(count(render(), 'b@example.com')).toBe(1)
    expect(render({ rows: [toInterviewerRow({ invitation_id: 3, name: '면접관C', email: '' })] })).toContain(
      '계정 없음',
    )
    expect(render({ asking: 2 })).toContain('b@example.com 님의 초대를 취소할까요?')
  })

  it('초대된 사람이 없으면 안내한다', () => {
    const html = render({ rows: [] })

    expect(html).toContain('초대된 면접관이 없습니다')
    expect(html).not.toContain('면접관 0명')
  })

  it('확인 상자는 고른 줄만 된다', () => {
    const html = render({ asking: 1 })

    expect(count(html, '그대로 두기')).toBe(1)
    expect(html).toContain('이 공고의 지원자를 바로 볼 수 없게 됩니다.')
    expect(count(html, '>초대 취소</button>')).toBe(2)
  })

  it('회사 메일이 아닐 때만 그 안내가 있다', () => {
    const notice = (isCompanyEmail: boolean) =>
      render({ notice: { kind: 'NOT_REGISTERED', email: 'a@example.com', isCompanyEmail } })

    expect(notice(true)).toContain('초대하면 멤버로도 함께 등록돼요.')
    expect(notice(true)).not.toContain('회사 메일이 아니에요')
    expect(notice(false)).toContain('회사 메일이 아니에요')
  })

  it('차단 안내는 이름(없으면 이메일)과 질문, 버튼이 있다', () => {
    const notice = (kind: 'BLOCKED' | 'BLOCKED_INVITED', name: string) =>
      render({
        notice: toNoticeView({ kind, name, email: 'x@example.com', accountId: 1, accountEmail: 'x@example.com' }),
      })

    expect(notice('BLOCKED', '면접관X')).toContain('면접관X 님')
    expect(notice('BLOCKED', '면접관X')).toContain('차단된 계정이에요. 활성으로 바꾸고 초대할까요?')
    expect(notice('BLOCKED', '면접관X')).toContain('>활성으로 바꾸고 초대</button>')
    expect(notice('BLOCKED_INVITED', '')).toContain('x@example.com 님')
    expect(notice('BLOCKED_INVITED', '')).toContain('>활성으로 바꾸기</button>')
  })

  it('추천 목록은 읽기용 이름과 고른 줄을 알리고, 이메일을 이름으로 썼으면 한 번만 보여준다', () => {
    const matches = [
      { email: 'c@example.com', name: '면접관C', detail: 'c@example.com' },
      { email: 'd@example.com', name: 'd@example.com', detail: null },
    ]
    const html = render({ rows: [], matches, highlighted: 'd@example.com' })

    expect(html).toContain('aria-label="추천하는 사람"')
    expect(html).toContain('aria-expanded="true"')
    expect(html).toMatch(/aria-activedescendant="[^"]+-1"/)
    expect(count(html, 'aria-selected="true"')).toBe(1)
    expect(count(html, '>d@example.com<')).toBe(1)
    expect(render()).not.toContain('role="listbox"')
  })

  it('받는 중과 받지 못했을 때 안내한다', () => {
    expect(render({ waiting: true })).toContain('사람 목록을 불러오는 중...')
    expect(render({ loadFailed: true })).toContain('사람 목록을 불러오지 못했어요. 이메일을 끝까지 적으면 초대할 수 있어요')
  })

  it('저장하는 동안에는 입력 칸과 버튼을 막는다', () => {
    const html = render({ saving: true, email: 'a@example.com' })

    expect(html).toMatch(/<input[^>]*readOnly=""/i)
    expect(count(html, 'disabled=""')).toBe(3)
  })
})

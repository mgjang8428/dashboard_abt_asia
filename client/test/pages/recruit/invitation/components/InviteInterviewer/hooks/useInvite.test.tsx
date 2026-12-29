import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { useInvite } from '../../../../../../../src/pages/recruit/invitation/components/InviteInterviewer/hooks/useInvite.ts'

const typed = vi.hoisted(() => ({ email: '', candidates: null as { name: string; email: string }[] | null }))
const recruit = vi.hoisted(() => ({ state: { boards: {}, expandedId: null, savingInvitation: false } }))

// 서버 렌더링은 store의 처음 값만 읽으므로 지금 값을 읽게 바꾸고, 입력한 값은 store를 만들 때 넣는다
vi.mock('zustand', () => ({
  useStore: (store: { getState: () => object }, selector: (state: object) => unknown) => selector(store.getState()),
}))
vi.mock('../../../../../../../src/store/recruit/inviteStore.ts', async (original) => {
  const actual = await original<typeof import('../../../../../../../src/store/recruit/inviteStore.ts')>()
  return {
    ...actual,
    createInviteStore: (options: Parameters<typeof actual.createInviteStore>[0]) => {
      const store = actual.createInviteStore(options)
      store.getState().change(typed.email)
      store.setState({ candidates: typed.candidates })
      return store
    },
  }
})
vi.mock('../../../../../../../src/store/recruit/recruitStore.ts', () => ({
  useRecruitStore: (selector: (state: object) => unknown) => selector(recruit.state),
}))

function canSubmit(email: string, saving = false) {
  typed.email = email
  recruit.state = { boards: {}, expandedId: null, savingInvitation: saving }
  function Probe() {
    return <>{String(useInvite('P-1').canSubmit)}</>
  }
  return renderToStaticMarkup(<Probe />)
}

describe('useInvite', () => {
  it('입력이 비었거나 빈칸뿐이면, 또는 저장하는 중이면 초대를 누를 수 없다', () => {
    expect(canSubmit('')).toBe('false')
    expect(canSubmit('   ')).toBe('false')
    expect(canSubmit('a')).toBe('true')
    expect(canSubmit('a@example.com', true)).toBe('false')
  })
})

describe('useInvite 추천 목록', () => {
  it('초대된 사람을 빼고, 성명이 비면 이메일을 이름 자리에 한 번만 쓴다', () => {
    typed.email = 'aa'
    typed.candidates = [
      { name: '면접관A', email: 'aa1@example.com' },
      { name: '면접관B', email: 'aa2@example.com' },
      { name: '', email: 'aa3@example.com' },
    ]
    const board = { posting: { title: '공고 A' }, invitations: [{ invitation_id: 1, name: '면접관A', email: 'aa1@example.com' }] }
    recruit.state = { boards: { 'P-1': board }, expandedId: 'P-1', savingInvitation: false } as never
    function Probe() {
      return <>{JSON.stringify(useInvite('P-1').matches)}</>
    }

    const html = renderToStaticMarkup(<Probe />).replaceAll('&quot;', '"')

    expect(JSON.parse(html)).toEqual([
      { email: 'aa2@example.com', name: '면접관B', detail: 'aa2@example.com' },
      { email: 'aa3@example.com', name: 'aa3@example.com', detail: null },
    ])
  })
})

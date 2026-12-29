import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { useInvite } from '../../../../../../../src/pages/recruit/invitation/components/InviteInterviewer/hooks/useInvite.ts'

const typed = vi.hoisted(() => ({ email: '' }))
const recruit = vi.hoisted(() => ({ state: { boards: {}, expandedId: null, savingInvitation: false } }))

// 서버 렌더링은 store의 처음 값만 읽으므로 지금 값을 읽게 바꾸고, 입력한 값은 store를 만들 때 넣는다
vi.mock('zustand', () => ({
  useStore: (store: { getState: () => object }, selector: (state: object) => unknown) => selector(store.getState()),
}))
vi.mock('../../../../../../../src/store/recruit/inviteStore.ts', async (original) => {
  const actual = await original<typeof import('../../../../../../../src/store/recruit/inviteStore.ts')>()
  return {
    createInviteStore: (options: Parameters<typeof actual.createInviteStore>[0]) => {
      const store = actual.createInviteStore(options)
      store.getState().change(typed.email)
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

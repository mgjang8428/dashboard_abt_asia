import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import DashboardPage from '../../../../src/pages/dashboard/DashboardPage.tsx'

const auth = vi.hoisted(() => ({ me: null as { is_admin: boolean } | null }))

// 서버 렌더링은 store의 처음 값만 읽으므로 지금 값을 읽게 바꾸고, 불러온 상태는 store를 만들 때 넣는다
vi.mock('zustand', () => ({
  useStore: (store: { getState: () => object }, selector: (state: object) => unknown) => selector(store.getState()),
}))
vi.mock('../../../../src/store/auth/authStore.ts', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
vi.mock('../../../../src/store/dashboard/widgetStore.ts', async (original) => {
  const actual = await original<typeof import('../../../../src/store/dashboard/widgetStore.ts')>()
  return {
    createWidgetStore: () => {
      const store = actual.createWidgetStore()
      store.setState({
        loadState: 'ready',
        widgets: [
          { widget_id: 1, title: '월별 인원', updated_at: '2026-12-30T10:00:00+09:00', metric_id: null, metric: null },
        ],
      })
      return store
    },
  }
})

describe('useDashboard', () => {
  it('로그인한 사람이 관리자일 때만 버튼을 보여준다', () => {
    auth.me = { is_admin: true }
    const admin = renderToStaticMarkup(<DashboardPage />)
    expect(admin).toContain('칸 추가')
    expect(admin).toContain('수정')
    expect(admin).toContain('삭제')

    for (const me of [{ is_admin: false }, null]) {
      auth.me = me
      const html = renderToStaticMarkup(<DashboardPage />)
      expect(html).toContain('월별 인원')
      expect(html).not.toContain('<button')
    }
  })
})

import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { StateCreator } from 'zustand'
import { useMainLayout } from '../../src/layouts/hooks/useMainLayout.ts'
import type { Me } from '../../src/model/auth/authApi.ts'
import MainRoutes from '../../src/routes/MainRoutes.tsx'
import { useNavigationStore } from '../../src/store/navigationStore.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로, 로그인 store는 가짜로 바꾸고 다른 store는 지금 값을 읽게 한다
const auth = vi.hoisted(() => ({ me: null as unknown, logout: () => {} }))
vi.mock('../../src/store/auth/authStore.ts', () => ({
  useAuthStore: Object.assign((selector: (state: typeof auth) => unknown) => selector(auth), { subscribe: () => () => {} }),
}))
vi.mock('zustand', async () => {
  const { createStore } = await import('zustand/vanilla')
  return {
    create: () => <T,>(initializer: StateCreator<T>) => {
      const store = createStore<T>()(initializer)
      return Object.assign((selector: (state: T) => unknown) => selector(store.getState()), store)
    },
  }
})
// 공고 API는 채용 공고 화면만 부른다. 그 화면이 열리는지로 확인한다. 대시보드도 열리는지만 본다
vi.mock('../../src/pages/recruit/RecruitPage.tsx', () => ({ default: () => <p>공고 화면</p> }))
vi.mock('../../src/routes/AdminRoutes.tsx', () => ({ default: () => <p>관리 화면</p> }))
vi.mock('../../src/pages/dashboard/DashboardPage.tsx', () => ({ default: () => <p>대시보드 화면</p> }))

const signIn = (menus: string[], is_admin = false) => {
  const me: Me = { email: 'a@example.com', is_admin, role_name: null, menus, employee: null }
  auth.me = me
}

type MainLayoutHook = ReturnType<typeof useMainLayout>

/** 동작을 차례로 하고, 처음과 각 동작 뒤에 보이는 화면을 돌려준다. */
function visit(...actions: ((hook: MainLayoutHook) => void)[]) {
  const pages: MainLayoutHook['page'][] = []
  function Probe() {
    const hook = useMainLayout()
    const [step, setStep] = useState(0)
    pages[step] = hook.page
    if (step < actions.length) {
      actions[step](hook)
      setStep(step + 1)
    }
    return null
  }
  renderToStaticMarkup(<Probe />)
  return pages
}

const render = () => renderToStaticMarkup(<MainRoutes />)
const mainCount = (html: string) => html.match(/<main[ >]/g)?.length ?? 0

describe('MainRoutes', () => {
  beforeEach(() => {
    signIn(['recruit', 'dashboard'])
    useNavigationStore.getState().goHome()
  })

  it('첫 화면은 볼 수 있는 첫 메뉴다', () => {
    const html = render()

    expect(html).toContain('공고 화면')
    expect(mainCount(html)).toBe(1)
  })

  it('menus가 dashboard뿐이면 대시보드가 열리고 공고 화면을 열지 않는다', () => {
    signIn(['dashboard'])
    const html = render()

    expect(html).toContain('대시보드 화면')
    expect(html).not.toContain('공고 화면')
    expect(mainCount(html)).toBe(1)
  })

  it.each([
    [['recruit', 'dashboard'], 'recruit'],
    [['dashboard'], 'dashboard'],
  ])('menus가 %j이면 로고는 %s로 간다', (menus, first) => {
    signIn(menus, true)

    expect(visit((hook) => hook.openAdmin(), (hook) => hook.goHome())).toEqual([first, 'admin', first])
  })

  it('menus가 비어 있으면 탭 줄 없이 안내와 로그아웃 버튼을 보여주고 공고 화면을 열지 않는다', () => {
    signIn([])
    const html = render()

    expect(html).toContain('볼 수 있는 메뉴가 없습니다. 담당자에게 문의해 주세요')
    expect(html).toContain('로그아웃')
    expect(html).not.toContain('<nav')
    expect(mainCount(html)).toBe(1)
    expect(html).not.toContain('공고 화면')
  })

  it('관리 화면은 관리자에게만 그린다', () => {
    useNavigationStore.getState().openPage('admin')
    signIn(['recruit'], true)
    expect(render()).toContain('관리 화면')
    // 관리 화면의 <main>은 AdminLayout이 가지므로 여기서 감싸지 않는다
    expect(mainCount(render())).toBe(0)

    signIn(['recruit'])
    const html = render()
    expect(html).not.toContain('관리 화면')
    expect(html).not.toContain('공고 화면')
  })
})

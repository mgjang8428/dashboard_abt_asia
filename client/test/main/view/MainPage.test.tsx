import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Me } from '../../../src/auth/model/authApi.ts'
import MainPage from '../../../src/main/view/MainPage.tsx'
import { useMainPage } from '../../../src/main/viewmodel/useMainPage.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const auth = vi.hoisted(() => ({ me: null as unknown, logout: () => {} }))
vi.mock('../../../src/auth/viewmodel/authStore.ts', () => ({
  useAuthStore: (selector: (state: typeof auth) => unknown) => selector(auth),
}))
// 공고 API는 채용 공고 화면만 부른다. 그 화면이 열리는지로 확인한다
vi.mock('../../../src/recruit/view/RecruitPage.tsx', () => ({ default: () => <p>공고 화면</p> }))
vi.mock('../../../src/admin/view/AdminPage.tsx', () => ({ default: () => <p>관리 화면</p> }))

const signIn = (menus: string[], is_admin = false) => {
  const me: Me = { email: 'a@example.com', is_admin, role_name: null, menus, employee: null }
  auth.me = me
}

type MainPageHook = ReturnType<typeof useMainPage>

/** 동작을 차례로 하고, 처음과 각 동작 뒤에 보이는 화면을 돌려준다. */
function visit(...actions: ((hook: MainPageHook) => void)[]) {
  const pages: MainPageHook['page'][] = []
  function Probe() {
    const hook = useMainPage()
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

const render = () => renderToStaticMarkup(<MainPage />)
const tabs = (html: string) =>
  [...(html.match(/<nav aria-label="화면".*?<\/nav>/)?.[0] ?? '').matchAll(/>([^<>]+)<\/button>/g)].map(([, label]) => label)

describe('MainPage', () => {
  beforeEach(() => signIn(['recruit', 'dashboard']))

  it('menus에 있는 탭만 정해진 순서로 보여주고, 모르는 이름은 무시한다', () => {
    signIn(['unknown', 'dashboard', 'recruit'])
    expect(tabs(render())).toEqual(['채용 공고', '대시보드'])

    signIn(['recruit', 'unknown'])
    expect(tabs(render())).toEqual(['채용 공고'])
  })

  it('첫 화면은 볼 수 있는 첫 메뉴다', () => {
    expect(render()).toContain('공고 화면')
  })

  it('menus가 dashboard뿐이면 대시보드가 열리고 공고 화면을 열지 않는다', () => {
    signIn(['dashboard'])
    const html = render()

    expect(html).toContain('준비 중입니다')
    expect(html).not.toContain('공고 화면')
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
    expect(html).not.toContain('공고 화면')
  })
})

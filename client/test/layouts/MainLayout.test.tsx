import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import MainLayout from '../../src/layouts/MainLayout.tsx'
import type { Me } from '../../src/model/auth/authApi.ts'

// 서버 렌더링은 store의 처음 값만 읽으므로 store를 가짜로 바꾼다
const auth = vi.hoisted(() => ({ me: null as unknown, logout: () => {} }))
vi.mock('../../src/store/auth/authStore.ts', () => ({
  useAuthStore: Object.assign((selector: (state: typeof auth) => unknown) => selector(auth), { subscribe: () => () => {} }),
}))

const signIn = (menus: string[]) => {
  const me: Me = { email: 'a@example.com', is_admin: false, role_name: null, menus, employee: null }
  auth.me = me
}

const render = () => renderToStaticMarkup(<MainLayout>내용</MainLayout>)
const tabs = (html: string) =>
  [...(html.match(/<nav aria-label="화면".*?<\/nav>/)?.[0] ?? '').matchAll(/>([^<>]+)<\/button>/g)].map(([, label]) => label)

describe('MainLayout', () => {
  it('menus에 있는 탭만 정해진 순서로 보여주고, 모르는 이름은 무시한다', () => {
    signIn(['unknown', 'dashboard', 'recruit'])
    expect(tabs(render())).toEqual(['채용 공고', '대시보드'])

    signIn(['recruit', 'unknown'])
    expect(tabs(render())).toEqual(['채용 공고'])
  })
})

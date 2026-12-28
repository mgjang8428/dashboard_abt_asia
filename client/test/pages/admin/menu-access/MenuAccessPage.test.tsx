import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import MenuAccessPage from '../../../../src/pages/admin/menu-access/MenuAccessPage.tsx'
import { toRoleGroup, useMenuAccess } from '../../../../src/pages/admin/menu-access/hooks/useMenuAccess.ts'

vi.mock('../../../../src/pages/admin/menu-access/hooks/useMenuAccess.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/pages/admin/menu-access/hooks/useMenuAccess.ts')>()),
  useMenuAccess: vi.fn(),
}))

const groups = [
  toRoleGroup({ role_id: 2, name: null, menus: { recruit: true, dashboard: false } }),
  toRoleGroup({ role_id: 3, name: '일반', menus: { recruit: false, dashboard: true } }),
]

const render = (state: Partial<ReturnType<typeof useMenuAccess>> = {}) => {
  vi.mocked(useMenuAccess).mockReturnValue({
    loadState: 'ready',
    groups,
    saving: false,
    saveError: null,
    retry: vi.fn(),
    toggle: vi.fn(),
    ...state,
  })
  return renderToStaticMarkup(<MenuAccessPage />)
}
const attributes = (html: string, name: string) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, 'g'))].map(([, v]) => v)

describe('MenuAccessPage', () => {
  it('권한마다 제목이 있는 묶음으로 나누고, 이름이 없으면 번호로 보여준다', () => {
    const html = render()

    expect(attributes(html, 'role').filter((role) => role === 'group')).toHaveLength(2)
    expect(html).toMatch(/<h4 id="([^"]+)"[^>]*>권한 2번<\/h4>/)
    expect(html).toMatch(/<h4 id="([^"]+)"[^>]*>일반<\/h4>/)
    expect(attributes(html, 'aria-checked')).toEqual(['true', 'false', 'false', 'true'])
  })

  it('저장하는 동안 모든 스위치를 막는다', () => {
    expect(attributes(render({ saving: true }), 'aria-disabled')).toEqual(['true', 'true', 'true', 'true'])
    expect(attributes(render(), 'aria-disabled')).toEqual(['false', 'false', 'false', 'false'])
  })

  it('저장에 실패한 이유를 보여준다', () => {
    expect(render({ saveError: '실패 이유' })).toMatch(/role="alert"[^>]*>실패 이유/)
  })

  it('불러오는 중과 불러오지 못함을 구분하고, 실패하면 다시 시도할 수 있다', () => {
    const loading = render({ loadState: 'loading', groups: [] })
    expect(loading).toContain('불러오는 중')
    expect(loading).not.toContain('다시 시도')

    const failed = render({ loadState: 'error', groups: [] })
    expect(failed).toContain('권한별 메뉴를 불러오지 못했습니다')
    expect(failed).toContain('다시 시도')
    expect(failed).not.toContain('role="switch"')
  })
})

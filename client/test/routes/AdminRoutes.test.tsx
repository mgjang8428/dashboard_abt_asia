import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import AdminRoutes from '../../src/routes/AdminRoutes.tsx'
import type { AdminMenu } from '../../src/routes/hooks/useAdminPage.ts'

// 화면은 서버를 부르므로 이름만 보여주는 가짜로 바꾼다
vi.mock('../../src/pages/admin/user/UserManagePage.tsx', () => ({ default: () => <p>사용자 화면</p> }))
vi.mock('../../src/pages/admin/menu-access/MenuAccessPage.tsx', () => ({ default: () => <p>메뉴 권한 화면</p> }))
vi.mock('../../src/pages/admin/sync/SyncPage.tsx', () => ({ default: () => <p>동기화 화면</p> }))
vi.mock('../../src/pages/admin/log/SystemLogPage.tsx', () => ({ default: () => <p>로그 화면</p> }))
vi.mock('../../src/pages/admin/setting/SystemSettingPage.tsx', () => ({ default: () => <p>설정 화면</p> }))
vi.mock('../../src/pages/admin/gemini-test/GeminiTestPage.tsx', () => ({ default: () => <p>실험 화면</p> }))

/** 메뉴를 차례로 고른 뒤의 화면. */
function visit(...menus: AdminMenu[]) {
  function Probe() {
    // 상태를 이 컴포넌트에 두려고 함수로 부른다
    const layout = AdminRoutes()
    const [step, setStep] = useState(0)
    if (step < menus.length) {
      layout.props.onSelect(menus[step])
      setStep(step + 1)
    }
    return layout
  }
  return renderToStaticMarkup(<Probe />)
}

describe('AdminRoutes', () => {
  it('처음에는 사용자 관리가 열린다', () => {
    const html = visit()

    expect(html).toContain('사용자 화면')
    expect(html).toMatch(/aria-current="page"[^>]*>사용자 관리</)
  })

  it.each([
    ['menuAccess', '권한별 메뉴', '메뉴 권한 화면'],
    ['syncs', '직원 데이터 수동 동기화', '동기화 화면'],
    ['logs', '시스템 로그', '로그 화면'],
    ['settings', '시스템 설정', '설정 화면'],
    ['geminiTest', 'Gemini 읽기 실험 \\(임시\\)', '실험 화면'],
  ] as const)('%s 메뉴를 고르면 그 화면이 나온다', (menu, label, page) => {
    const html = visit(menu)

    expect(html).toContain(page)
    expect(html).not.toContain('사용자 화면')
    expect(html).toMatch(new RegExp(`aria-current="page"[^>]*>${label}<`))
  })
})

import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import AdminRoutes from '../../src/routes/AdminRoutes.tsx'
import type { AdminMenu } from '../../src/routes/hooks/useAdminPage.ts'

/** 메뉴를 고른 뒤의 화면. 서버 호출은 effect에서 하므로 서버 렌더링에서는 일어나지 않는다. */
function visit(menu: AdminMenu) {
  function Probe() {
    const layout = AdminRoutes()
    const [selected, setSelected] = useState(false)
    if (!selected) {
      layout.props.onSelect(menu)
      setSelected(true)
    }
    return layout
  }
  return renderToStaticMarkup(<Probe />)
}

describe('관리 화면의 내용 영역', () => {
  it.each([
    ['users', '사용자 관리'],
    ['menuAccess', '권한별 메뉴'],
    ['syncs', '직원 데이터 수동 동기화'],
    ['logs', '시스템 로그'],
    ['settings', '시스템 설정'],
  ] as const)('%s 화면은 <main>이 하나이고 제목이 그 안에 있다', (menu, title) => {
    const html = visit(menu)

    expect(html.match(/<main[ >]/g)).toHaveLength(1)
    expect(html).toMatch(new RegExp(`<main[^>]*>.*<h3>${title}</h3>.*</main>`))
  })
})

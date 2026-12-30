import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Header from '../../../src/layouts/components/Header.tsx'
import { toUserName } from '../../../src/layouts/hooks/useMainLayout.ts'
import type { Me } from '../../../src/model/auth/authApi.ts'

describe('Header', () => {
  it('성명이 비면 이름 자리에 이메일이 나온다', () => {
    const me = { email: 'a@example.com', is_admin: false, employee: { name: '' } } as Me
    const html = renderToStaticMarkup(
      <Header me={me} userName={toUserName(me)} adminSelected={false} onHome={() => {}} onAdmin={() => {}} onLogout={() => {}} />,
    )

    expect(html).toContain('a@example.com 님')
  })
})

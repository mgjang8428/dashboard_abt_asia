import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { User } from '../../../../src/model/admin/userApi.ts'
import DeletedUserList from '../../../../src/pages/admin/user/components/DeletedUserList.tsx'
import UserManagePage from '../../../../src/pages/admin/user/UserManagePage.tsx'
import UserTable from '../../../../src/pages/admin/user/components/UserTable/UserTable.tsx'
import { toDeletedRow } from '../../../../src/pages/admin/user/hooks/useDeletedUsers.ts'
import { toUserRow, useUserManage } from '../../../../src/pages/admin/user/hooks/useUserManage.ts'

// 화면 전체는 상태만 바꿔 그린다
vi.mock('../../../../src/pages/admin/user/hooks/useUserManage.ts', async (original) => ({
  ...(await original<object>()),
  useUserManage: vi.fn(),
}))

const reason = '인사 명부와 퇴사자명부에 모두 있습니다'

const user = (values: Partial<User> = {}): User => ({
  account_id: 1,
  type: 'EMPLOYEE',
  employee_no: '001',
  name: '홍길동',
  corporation: '',
  team: '',
  part: '',
  email: 'hong@example.com',
  role_id: 3,
  status: 'ACTIVE',
  has_logged_in: false,
  is_me: false,
  created_at: '2026-12-24T10:00:00+09:00',
  sync_warning: '',
  ...values,
})

const deletedRow = toDeletedRow({
  employee_id: 3,
  employee_no: '003',
  name: '박영희',
  corporation: '에이비티아시아',
  team: '개발',
  deleted_at: '2026-12-25T10:00:00+09:00',
})

/** 태그를 뺀, 화면에 보이는 글. */
const text = (element: ReactElement) =>
  renderToStaticMarkup(element)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

const table = (type: User['type'], shown: User) => (
  <UserTable
    type={type}
    users={[toUserRow(shown)]}
    roles={[]}
    savingIds={[]}
    emptyMessage=""
    onChangeRole={() => {}}
    onChangeStatus={() => {}}
    onEdit={() => {}}
    onDelete={() => {}}
  />
)

const page = (state: Partial<ReturnType<typeof useUserManage>> = {}) => {
  vi.mocked(useUserManage).mockReturnValue({
    loadState: 'ready',
    retry: vi.fn(),
    roles: [],
    tab: 'EMPLOYEE',
    setTab: vi.fn(),
    deleted: { loadState: 'loading', rows: [], count: null, load: vi.fn() },
    search: '',
    setSearch: vi.fn(),
    statusFilter: 'ALL',
    setStatusFilter: vi.fn(),
    counts: { EMPLOYEE: 1, CUSTOM: 0 },
    shownUsers: [toUserRow(user())],
    savingIds: [],
    saveError: null,
    setStatus: vi.fn(),
    setRole: vi.fn(),
    remove: vi.fn(),
    formTarget: null,
    openForm: vi.fn(),
    closeForm: vi.fn(),
    applySaved: vi.fn(),
    confirmation: null,
    confirm: vi.fn(),
    cancelConfirm: vi.fn(),
    ...state,
  })
  return <UserManagePage />
}

describe('동기화 경고 아이콘', () => {
  it('경고가 있는 직원에게만 보여주고, 초점을 받으며 이름에 사유가 있다', () => {
    const html = renderToStaticMarkup(table('EMPLOYEE', user({ sync_warning: reason })))

    expect(html).toMatch(new RegExp(`<span role="img" tabindex="0" aria-label="동기화 경고: ${reason}"`))
    expect(renderToStaticMarkup(table('EMPLOYEE', user()))).not.toContain('role="img"')
  })

  it('임의 사용자 탭에는 보여주지 않는다', () => {
    const shown = user({ type: 'CUSTOM', sync_warning: reason })

    expect(renderToStaticMarkup(table('CUSTOM', shown))).not.toContain(reason)
  })
})

describe('삭제된 직원 탭', () => {
  it('사번, 성명, 법인명, 팀, 삭제 시각을 버튼 없이 보여준다', () => {
    const element = <DeletedUserList loadState="ready" rows={[deletedRow]} onRetry={() => {}} />

    expect(text(element)).toContain('사번 성명 법인명 팀 삭제 시각')
    expect(text(element)).toContain('003 박영희 에이비티아시아 개발 2026-12-25 10:00:00')
    expect(renderToStaticMarkup(element)).not.toContain('<button')
  })

  it.each([
    ['loading' as const, '불러오는 중...'],
    ['ready' as const, '삭제된 직원이 없습니다'],
    ['error' as const, '삭제된 직원 목록을 불러오지 못했습니다 다시 시도'],
  ])('%s 상태의 안내를 보여준다', (loadState, message) => {
    expect(text(<DeletedUserList loadState={loadState} rows={[]} onRetry={() => {}} />)).toContain(message)
  })

  it('이 탭에서는 검색, 상태 고르기, 직원 표를 숨긴다', () => {
    const html = renderToStaticMarkup(page({ tab: 'DELETED', shownUsers: [] }))

    expect(html).not.toMatch(/type="search"|<select|임의 사용자 등록|<table/)
    expect(renderToStaticMarkup(page())).toMatch(/type="search"[\s\S]*aria-label="상태"/)
  })

  it('삭제된 직원을 불러오지 못해도 다른 탭은 그대로 쓸 수 있다', () => {
    const deleted = { loadState: 'error' as const, rows: [], count: null, load: vi.fn() }
    const html = renderToStaticMarkup(page({ deleted }))

    expect(html).toMatch(/type="search"[\s\S]*<table/)
    expect(html).toContain('홍길동')
    expect(html).not.toContain('불러오지 못했습니다')
    expect(text(page({ deleted, tab: 'DELETED', shownUsers: [] }))).toContain(
      '삭제된 직원 목록을 불러오지 못했습니다 다시 시도',
    )
  })

  it('인원수는 불러온 뒤에만 보여준다', () => {
    const deleted = { loadState: 'ready' as const, rows: [deletedRow], count: 1, load: vi.fn() }

    expect(text(page())).not.toMatch(/삭제된 직원 +\d/)
    expect(text(page({ deleted }))).toContain('삭제된 직원 1')
  })
})

describe('성명이 빈 사용자', () => {
  it('성명 칸과 권한의 읽기용 이름에 이메일이 나온다', () => {
    const html = renderToStaticMarkup(table('CUSTOM', user({ type: 'CUSTOM', name: '', email: 'a@example.com' })))

    expect(html).toMatch(/<td class="font-medium text-gray-900">a@example\.com/)
    expect(html).toContain('aria-label="a@example.com 권한"')
  })
})

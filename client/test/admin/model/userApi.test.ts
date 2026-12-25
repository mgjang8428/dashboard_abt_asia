import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeRole, changeStatus, createUser, deleteUser, getDeletedUsers, getUsers, updateUser } from '../../../src/admin/model/userApi.ts'
import { ApiError } from '../../../src/api/apiError.ts'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'

vi.mock('../../../src/api/callServer.ts')

describe('userApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('사용자 목록과 권한을 토큰과 함께 받는다', async () => {
    const data = { users: [], roles: [{ role_id: 1, name: '관리자' }] }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data })

    await expect(getUsers()).resolves.toEqual(data)
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/admin/users', token: 'a' }))
  })

  it('삭제된 직원 목록을 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: [] })

    await expect(getDeletedUsers()).resolves.toEqual([])
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/admin/users/deleted' }))
  })

  it.each([
    ['상태', () => changeStatus(2, 'BLOCKED'), '/admin/users/status', { account_id: 2, status: 'BLOCKED' }],
    ['권한', () => changeRole(2, 1), '/admin/users/role', { account_id: 2, role_id: 1 }],
  ])('%s를 바꾸고 바뀐 사용자를 받는다', async (_name, change, url, body) => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { account_id: 2 } })

    await expect(change()).resolves.toEqual({ account_id: 2 })
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'PUT', url, data: body }))
  })

  const profile = { name: '김외부', email: 'guest@example.com', corporation: '', team: '', part: '' }

  it.each([
    ['등록', 'POST', () => createUser({ ...profile, role_id: 4 }), { ...profile, role_id: 4 }],
    ['수정', 'PUT', () => updateUser({ ...profile, account_id: 2 }), { ...profile, account_id: 2 }],
  ])('임의 사용자를 %s하고 그 사용자를 받는다', async (_name, method, send, body) => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { account_id: 2 } })

    await expect(send()).resolves.toEqual({ account_id: 2 })
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method, url: '/admin/users', data: body }))
  })

  it('삭제할 계정 번호를 문자열 params로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: null })

    await expect(deleteUser(2)).resolves.toBeUndefined()
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'DELETE', url: '/admin/users', params: { account_id: '2' } }),
    )
  })

  it('거부되면 서버의 안내를 담은 ApiError를 던진다', async () => {
    const message = '자기 자신의 상태는 바꿀 수 없습니다'
    vi.mocked(callServer).mockResolvedValue({ status: 400, data: { code: 'CODE', message } })

    await expect(changeStatus(1, 'BLOCKED')).rejects.toThrow(new ApiError(400, 'CODE', message))
  })
})

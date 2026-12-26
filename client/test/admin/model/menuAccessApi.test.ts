import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMenuAccess, updateMenuAccess } from '../../../src/admin/model/menuAccessApi.ts'
import { callServer } from '../../../src/api/callServer.ts'

vi.mock('../../../src/api/callServer.ts')

const roles = [{ role_id: 2, name: 'C레벨', menus: { recruit: true, dashboard: false } }]

describe('menuAccessApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { roles } })
  })

  it('권한별 메뉴 설정을 받는다', async () => {
    await expect(getMenuAccess()).resolves.toEqual(roles)
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/admin/menu-access' }))
  })

  it('권한과 메뉴 하나를 보내고 바뀐 전체를 받는다', async () => {
    await expect(updateMenuAccess(3, 'dashboard', true)).resolves.toEqual(roles)
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PUT',
        url: '/admin/menu-access',
        data: { role_id: 3, menu: 'dashboard', enabled: true },
      }),
    )
  })
})

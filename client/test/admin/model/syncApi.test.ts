import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSyncLogs, getSyncResetPreview, getSyncRuns, getSyncStatus, resetEmployeeSync, startEmployeeSync } from '../../../src/admin/model/syncApi.ts'
import { ApiError } from '../../../src/api/apiError.ts'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'

vi.mock('../../../src/api/callServer.ts')

describe('syncApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: [] })
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('직원 동기화를 실행한다', async () => {
    await startEmployeeSync()

    expect(callServer).toHaveBeenCalledWith({ method: 'POST', url: '/admin/syncs', data: { sync: 'employee' }, token: 'a' })
  })

  it('직원 동기화를 초기화하고 지운 수를 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { employees: 2, accounts: 3, invitations: 4 } })

    await expect(resetEmployeeSync()).resolves.toEqual({ employees: 2, accounts: 3, invitations: 4 })
    expect(callServer).toHaveBeenCalledWith({
      method: 'POST',
      url: '/admin/syncs/reset',
      data: { sync: 'employee' },
      token: 'a',
    })
  })

  it('초기화하면 지워질 면접관 초대 수를 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { invitations: 4 } })

    await expect(getSyncResetPreview()).resolves.toEqual({ invitations: 4 })
    expect(callServer).toHaveBeenCalledWith({
      method: 'GET',
      url: '/admin/syncs/reset',
      params: { sync: 'employee' },
      token: 'a',
    })
  })

  it('실행 기록, 현황, 로그를 받는다. 실행 번호는 문자열 params로 보낸다', async () => {
    await getSyncRuns()
    await getSyncStatus()
    await getSyncLogs(7)

    expect(vi.mocked(callServer).mock.calls.map(([{ method, url, params }]) => [method, url, params])).toEqual([
      ['GET', '/admin/syncs', undefined],
      ['GET', '/admin/syncs/status', undefined],
      ['GET', '/admin/syncs/logs', { run_id: '7' }],
    ])
  })

  it('거부되면 서버의 안내를 담은 ApiError를 던진다', async () => {
    const message = '다른 작업이 진행 중입니다. 잠시 뒤 다시 시도해 주세요'
    vi.mocked(callServer).mockResolvedValue({ status: 400, data: { code: 'CODE', message } })

    await expect(startEmployeeSync()).rejects.toThrow(new ApiError(400, 'CODE', message))
  })
})

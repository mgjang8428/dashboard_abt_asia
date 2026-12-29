import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import { cancelInvitation, createInvitation, getCandidates } from '../../../src/model/recruit/invitationApi.ts'

vi.mock('../../../src/api/callServer.ts')

describe('invitationApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { ok: 1 } })
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('초대는 이메일을 data로 보내고, 처음에는 confirm이 없다', async () => {
    await expect(createInvitation('P-1', 'a@example.com')).resolves.toEqual({ ok: 1 })
    expect(callServer).toHaveBeenCalledWith({
      method: 'POST',
      url: '/admin/invitations',
      data: { posting_id: 'P-1', email: 'a@example.com' },
      token: 'a',
    })
  })

  it('확인한 일과 계정 번호를 함께 보낸다', async () => {
    await createInvitation('P-1', 'a@example.com', { confirm: 'ACTIVATE', account_id: 3 })
    expect(vi.mocked(callServer).mock.calls[0][0].data).toEqual({
      posting_id: 'P-1',
      email: 'a@example.com',
      confirm: 'ACTIVATE',
      account_id: 3,
    })
  })

  it('추천할 사람은 받는 값 없이 읽는다', async () => {
    const candidates = [{ name: '면접관A', email: 'a@example.com' }]
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { candidates } })

    await expect(getCandidates()).resolves.toEqual(candidates)
    expect(callServer).toHaveBeenCalledWith({ method: 'GET', url: '/admin/invitations/candidates', token: 'a' })
  })

  it('취소는 초대 번호를 문자열 params로 보낸다', async () => {
    await cancelInvitation(7)
    expect(callServer).toHaveBeenCalledWith({
      method: 'DELETE',
      url: '/admin/invitations',
      params: { invitation_id: '7' },
      token: 'a',
    })
  })
})

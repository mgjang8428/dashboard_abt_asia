import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import { cancelInvitation, createInvitation, getCandidates } from '../../../src/recruit/model/invitationApi.ts'

vi.mock('../../../src/api/callServer.ts')

describe('invitationApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { ok: 1 } })
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('후보는 공고 번호를 params로 보낸다', async () => {
    await expect(getCandidates('P-1')).resolves.toEqual({ ok: 1 })
    expect(callServer).toHaveBeenCalledWith({
      method: 'GET',
      url: '/admin/invitations/candidates',
      params: { posting_id: 'P-1' },
      token: 'a',
    })
  })

  it('초대는 data로 보낸다', async () => {
    await createInvitation('P-1', 12)
    expect(callServer).toHaveBeenCalledWith({
      method: 'POST',
      url: '/admin/invitations',
      data: { posting_id: 'P-1', participant_id: 12 },
      token: 'a',
    })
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

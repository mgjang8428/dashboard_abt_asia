import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../src/api/apiError.ts'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import { getBoard, getBoards, getPostingBody, getPostings, savePostingBody } from '../../../src/model/recruit/postingApi.ts'

import { longHtml } from '../../support/longHtml.ts'

vi.mock('../../../src/api/callServer.ts')

describe('postingApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('공고 목록을 토큰과 함께 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { postings: [] } })

    await expect(getPostings()).resolves.toEqual([])
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/postings', token: 'a' }))
  })

  it('보드는 posting_id를 params로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicants: [] } })

    await expect(getBoard('P-1')).resolves.toEqual({ applicants: [] })
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/postings/board', params: { posting_id: 'P-1' } }),
    )
  })

  it('모든 보드를 한 번에 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { boards: [] } })

    await expect(getBoards()).resolves.toEqual([])
    expect(callServer).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/postings/boards' }))
  })

  it('본문은 posting_id를 params로 보내고 body_html을 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { body_html: '<p>본문</p>' } })

    await expect(getPostingBody('P-1')).resolves.toBe('<p>본문</p>')
    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'GET', url: '/postings/body', params: { posting_id: 'P-1' } }),
    )
  })

  it('저장은 고친 본문과 처음 본문을 한 글자도 바꾸지 않고 담는다', async () => {
    const draft = `  ${longHtml()}\n\n`
    const original = '<p>처음</p>\r\n'
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { body_html: '저장된 값' } })

    await expect(savePostingBody('P-1', draft, original)).resolves.toBe('저장된 값')

    expect(callServer).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PUT',
        url: '/admin/postings/body',
        data: { posting_id: 'P-1', body_html: draft, original_body_html: original },
      }),
    )
  })

  it('거부되면 서버의 안내를 담은 ApiError를 던진다', async () => {
    const message = '지원자를 볼 권한이 없습니다'
    vi.mocked(callServer).mockResolvedValue({ status: 403, data: { code: 'CODE', message } })

    await expect(getBoard('P-1')).rejects.toThrow(new ApiError(403, 'CODE', message))
  })
})

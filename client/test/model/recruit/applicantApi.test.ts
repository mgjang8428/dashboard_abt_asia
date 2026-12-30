import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import {
  createApplicant,
  deleteApplicant,
  moveStage,
  updateApplicant,
  updateMemo,
  type NewApplicant,
} from '../../../src/model/recruit/applicantApi.ts'

vi.mock('../../../src/api/callServer.ts')

describe('applicantApi', () => {
  beforeEach(() => {
    vi.mocked(callServer).mockReset()
    tokenStore.getState().setTokens({ accessToken: 'a', refreshToken: 'r' })
  })

  it('옮길 값을 PUT data로 보내고 지원자를 받는다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicant_id: 1 } })
    const move = { applicant_id: 1, updated_at: 'u', stage: 'REJECTED' as const }

    await expect(moveStage(move)).resolves.toEqual({ applicant_id: 1 })
    expect(callServer).toHaveBeenCalledWith({ method: 'PUT', url: '/admin/applicants/stage', data: move, token: 'a' })
  })

  it('등록할 값을 data로 보내고 지원자를 받는다', async () => {
    const applicant: NewApplicant = {
      posting_id: 'P-1',
      name: '지원자A',
      applied_on: '2026-12-25',
      email: 'a@example.com',
      career_summary: '',
      resume_link: '',
      portfolio_link: '',
      desired_salary: '4500',
      memo: '',
    }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicant_id: 1 } })

    await expect(createApplicant(applicant)).resolves.toEqual({ applicant_id: 1 })
    expect(callServer).toHaveBeenCalledWith({ method: 'POST', url: '/admin/applicants', data: applicant, token: 'a' })
  })

  it('바뀐 항목과 메모를 각각 PUT data로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicant_id: 1 } })
    const update = { applicant_id: 1, updated_at: 'u', name: '지원자B' }
    const memo = { applicant_id: 1, updated_at: 'u', memo: '' }

    await expect(updateApplicant(update)).resolves.toEqual({ applicant_id: 1 })
    await expect(updateMemo(memo)).resolves.toEqual({ applicant_id: 1 })

    expect(callServer).toHaveBeenNthCalledWith(1, { method: 'PUT', url: '/admin/applicants', data: update, token: 'a' })
    expect(callServer).toHaveBeenNthCalledWith(2, { method: 'PUT', url: '/admin/applicants/memo', data: memo, token: 'a' })
  })

  it('삭제할 지원자와 수정시각을 문자열 params로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: null })

    await deleteApplicant(1, '')

    expect(callServer).toHaveBeenCalledWith({
      method: 'DELETE',
      url: '/admin/applicants',
      params: { applicant_id: '1', updated_at: '' },
      token: 'a',
    })
  })
})

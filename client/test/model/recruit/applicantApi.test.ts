import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callServer } from '../../../src/api/callServer.ts'
import { tokenStore } from '../../../src/api/tokenStore.ts'
import {
  createApplicant,
  deleteApplicant,
  extractResume,
  moveStage,
  recommendApplicant,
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
      phone: '010-0000-0000',
      career_summary: '',
      resume_link: '',
      portfolio_link: '',
      desired_salary: '4500',
      memo: '',
      skills: ['포토샵'],
    }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicant_id: 1 } })

    await expect(createApplicant(applicant)).resolves.toEqual({ applicant_id: 1 })
    expect(callServer).toHaveBeenCalledWith({ method: 'POST', url: '/admin/applicants', data: applicant, token: 'a' })
  })

  it('지난 지원자 추가는 POST로 보낸다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: { applicant_id: 1 } })
    const recommendation = { applicant_id: 1, posting_id: 'P-1' }

    await recommendApplicant(recommendation)

    expect(callServer).toHaveBeenCalledWith({
      method: 'POST',
      url: '/admin/applicants/recommend',
      data: recommendation,
      token: 'a',
    })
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

  it('PDF의 base64와 화면에 보인 AI를 POST data로 보내고 읽은 값과 읽은 AI를 받는다', async () => {
    const extract = { name: '지원자A', email: null, career_summary: null, desired_salary: '4500', invalid_fields: ['email'], provider: 'claude' }
    vi.mocked(callServer).mockResolvedValue({ status: 200, data: extract })

    await expect(extractResume('JVBERi0=', 'claude')).resolves.toEqual(extract)
    expect(callServer).toHaveBeenCalledWith({
      method: 'POST',
      url: '/admin/applicants/extract',
      data: { file: 'JVBERi0=', provider: 'claude' },
      token: 'a',
    })
  })

  it('읽지 못하면 status와 message를 담은 에러를 던진다', async () => {
    vi.mocked(callServer).mockResolvedValue({ status: 400, data: { code: 'C', message: '읽지 못했습니다' } })

    await expect(extractResume('', 'gemini')).rejects.toMatchObject({ status: 400, message: '읽지 못했습니다' })
  })
})

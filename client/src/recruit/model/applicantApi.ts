import { api } from '../../api/api.ts'
import type { Applicant } from './postingApi.ts'

/** 지원자를 등록할 때 보내는 값. 적지 않은 선택 항목은 빈 문자열이다. */
export interface NewApplicant {
  posting_id: string
  name: string
  applied_on: string
  email: string
  career_summary: string
  resume_link: string
  portfolio_link: string
  /** 만원 단위. */
  desired_salary: string
  memo: string
}

/** 관리자만 쓸 수 있다. */
export async function createApplicant(applicant: NewApplicant): Promise<Applicant> {
  return (await api.post<Applicant>('/admin/applicants', applicant)).data
}

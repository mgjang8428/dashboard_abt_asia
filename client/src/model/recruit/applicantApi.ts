import { api } from '../../api/api.ts'
import type { AiProvider } from '../aiProvider.ts'
import type { Applicant, ApplicantStage } from './postingApi.ts'

/** 지원자를 등록할 때 보내는 값. 적지 않은 선택 항목은 빈 문자열이다. */
export interface NewApplicant {
  posting_id: string
  name: string
  applied_on: string
  email: string
  phone: string
  career_summary: string
  resume_link: string
  portfolio_link: string
  /** 만원 단위의 숫자이거나 글. */
  desired_salary: string
  memo: string
  /** 없으면 빈 배열. */
  skills: string[]
}

/** 수정 창에서 고치는 값. 메모는 따로 저장한다. */
export type ApplicantProfile = Omit<NewApplicant, 'posting_id' | 'memo' | 'skills'>

/** 정보를 고칠 때 보내는 값. 바뀐 항목만 담고, 빈 문자열은 값을 지운다. */
export interface ApplicantUpdate extends Partial<ApplicantProfile> {
  applicant_id: number
  /** 화면이 받은 수정시각. */
  updated_at: string
}

/** 메모를 고칠 때 보내는 값. */
export interface MemoUpdate {
  applicant_id: number
  updated_at: string
  memo: string
}

/** 지난 지원자를 공고에 추가할 때 보내는 값. */
export interface Recommendation {
  /** 고른 불합격 지원자. */
  applicant_id: number
  /** 추가할 공고. */
  posting_id: string
}

/** 지원자를 옮길 때 보내는 값. */
export interface StageMove {
  applicant_id: number
  /** 화면이 받은 수정시각. 그 사이 다른 사람이 바꿨으면 서버가 거부한다. */
  updated_at: string
  stage: ApplicantStage
}

/** 이력서 PDF에서 읽은 값. 찾지 못했거나 비운 값은 null이다. */
export interface ResumeExtract {
  name: string | null
  email: string | null
  career_summary: string | null
  desired_salary: string | null
  /** 찾았지만 규칙에 어긋나 비운 값의 이름. */
  invalid_fields: string[]
  /** 실제로 읽은 AI. */
  provider: AiProvider
}

/** 관리자만 쓸 수 있다. */
export async function createApplicant(applicant: NewApplicant): Promise<Applicant> {
  return (await api.post<Applicant>('/admin/applicants', applicant)).data
}

/** 관리자만 쓸 수 있다. 새로 만든 지원자를 돌려준다. */
export async function recommendApplicant(recommendation: Recommendation): Promise<Applicant> {
  return (await api.post<Applicant>('/admin/applicants/recommend', recommendation)).data
}

/** 관리자만 쓸 수 있다. */
export async function updateApplicant(update: ApplicantUpdate): Promise<Applicant> {
  return (await api.put<Applicant>('/admin/applicants', update)).data
}

/** 관리자만 쓸 수 있다. */
export async function updateMemo(update: MemoUpdate): Promise<Applicant> {
  return (await api.put<Applicant>('/admin/applicants/memo', update)).data
}

/** 관리자만 쓸 수 있다. updatedAt은 화면이 받은 수정시각이다. */
export async function deleteApplicant(applicantId: number, updatedAt: string): Promise<void> {
  await api.delete('/admin/applicants', { applicant_id: String(applicantId), updated_at: updatedAt })
}

/** 관리자만 쓸 수 있다. */
export async function moveStage(move: StageMove): Promise<Applicant> {
  return (await api.put<Applicant>('/admin/applicants/stage', move)).data
}

/**
 * 관리자만 쓸 수 있다. file은 PDF의 base64이고, 저장하지 않고 읽기만 한다.
 * provider는 화면에 보인 AI다. 지금 설정과 다르면 서버가 거부한다.
 */
export async function extractResume(file: string, provider: AiProvider): Promise<ResumeExtract> {
  return (await api.post<ResumeExtract>('/admin/applicants/extract', { file, provider })).data
}

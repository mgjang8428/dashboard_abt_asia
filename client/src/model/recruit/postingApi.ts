import { api } from '../../api/api.ts'
import type { Invitation } from './invitationApi.ts'

export type ApplicantStage =
  | 'DOCUMENT'
  | 'INTERVIEW_REQUEST'
  | 'INTERVIEW_DONE'
  | 'ONBOARDING'
  | 'REJECTED'

export interface Posting {
  posting_id: string
  title: string
  status: string
  /** 웹 주소가 아니면 null. */
  link: string | null
  /** 비어 있으면 빈 문자열. */
  job: string
}

/** 불합격을 뺀 단계별 인원 수. */
export interface StageCounts {
  DOCUMENT: number
  INTERVIEW_REQUEST: number
  INTERVIEW_DONE: number
  ONBOARDING: number
}

export interface PostingListItem extends Posting {
  /** 이 사람이 보드를 볼 수 있는지. */
  can_view_applicants: boolean
  /** 보드를 볼 수 있는 공고에만 있다. */
  stage_counts?: StageCounts
  /** 주황 카드 수. 보드를 볼 수 있는 공고에만 있다. */
  overdue_count?: number
}

/** 지원자. 보는 사람에게 보내지 않는 값은 필드 자체가 없다. */
export interface Applicant {
  applicant_id: number
  name: string
  stage: ApplicantStage
  interview_round: number
  applied_on: string
  career_summary: string
  portfolio_link: string | null
  /** 관리자, 초대받은 C레벨에게만 있다. */
  resume_link?: string | null
  /** 초대받은 일반이 보는 입사 프로세스 단계에는 없다. 옮긴 시각을 읽을 수 없으면 null. */
  days_in_stage?: number | null
  /** 초대받은 일반이 보는 입사 프로세스 단계에는 없다. */
  is_overdue?: boolean
  /** 관리자, C레벨에게만 있다. */
  desired_salary?: string
  /** 관리자에게만 있다. */
  memo?: string
  /** 관리자에게만 있다. 메모를 고친 적이 없으면 빈 문자열. */
  memo_updated_at?: string
  /** 관리자에게만 있다. */
  email?: string
  /** 관리자에게만 있다. 적지 않았으면 빈 문자열. */
  phone?: string
  /** 지원자를 볼 수 있으면 모두에게 있다. */
  skills?: string[]
  /** 관리자에게만 있다. 재추천이면 전에 불합격한 지원자의 번호, 아니면 null. */
  source_applicant_id?: number | null
  /** 관리자에게만 있다. */
  updated_at?: string
}

export interface Board {
  posting: Posting
  /** 초대된 면접관의 수. 0명이면 0이다. */
  interviewer_count: number
  /** 관리자에게만 있다. */
  invitations?: Invitation[]
  /** 서버가 정렬해 보낸다. */
  applicants: Applicant[]
  /** 관리자에게만 있다. */
  excluded_count?: number
}

/** 공고 목록. 서버가 정렬해 보낸다. */
export async function getPostings(): Promise<PostingListItem[]> {
  return (await api.get<{ postings: PostingListItem[] }>('/postings')).data.postings
}

export async function getBoard(postingId: string): Promise<Board> {
  return (await api.get<Board>('/postings/board', { posting_id: postingId })).data
}

/** 볼 수 있는 모든 공고의 보드. */
export async function getBoards(): Promise<Board[]> {
  return (await api.get<{ boards: Board[] }>('/postings/boards')).data.boards
}

/** 공고 본문 HTML. 격리된 iframe 밖에서 쓰지 않는다. */
export async function getPostingBody(postingId: string): Promise<string> {
  return (await api.get<{ body_html: string }>('/postings/body', { posting_id: postingId })).data.body_html
}

/** 본문을 저장하고 저장된 값을 받는다. originalBodyHtml은 편집을 시작할 때 읽은 본문이다. */
export async function savePostingBody(postingId: string, bodyHtml: string, originalBodyHtml: string): Promise<string> {
  const data = { posting_id: postingId, body_html: bodyHtml, original_body_html: originalBodyHtml }
  return (await api.put<{ body_html: string }>('/admin/postings/body', data)).data.body_html
}

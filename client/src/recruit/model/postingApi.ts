import { api } from '../../api/api.ts'
import type { Invitation } from './invitationApi.ts'

export type ApplicantStage =
  | 'DOCUMENT'
  | 'INTERVIEW_REQUEST'
  | 'INTERVIEW_DONE'
  | 'EVALUATION'
  | 'OFFER'
  | 'HIRED'
  | 'ON_HOLD'
  | 'REJECTED'

export interface Posting {
  posting_id: string
  title: string
  status: string
  /** 웹 주소가 아니면 null. */
  link: string | null
}

/** 6칸에 있는 단계별 인원 수. */
export interface StageCounts {
  DOCUMENT: number
  INTERVIEW_REQUEST: number
  INTERVIEW_DONE: number
  EVALUATION: number
  OFFER: number
  HIRED: number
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
  /** 초대받은 일반이 보는 오퍼레터 단계에는 없다. 옮긴 시각을 읽을 수 없으면 null. */
  days_in_stage?: number | null
  /** 초대받은 일반이 보는 오퍼레터 단계에는 없다. */
  is_overdue?: boolean
  /** 관리자, C레벨에게만 있다. */
  desired_salary?: string
  /** 관리자에게만 있다. */
  memo?: string
  /** 관리자에게만 있다. 메모를 고친 적이 없으면 빈 문자열. */
  memo_updated_at?: string
  /** 관리자에게만 있다. */
  email?: string
  /** 관리자에게만 있다. */
  updated_at?: string
}

export interface Board {
  posting: Posting
  interviewers: string[]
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

/** 공고 본문 HTML. 격리된 iframe 밖에서 쓰지 않는다. */
export async function getPostingBody(postingId: string): Promise<string> {
  return (await api.get<{ body_html: string }>('/postings/body', { posting_id: postingId })).data.body_html
}

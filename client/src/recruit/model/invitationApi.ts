import { api } from '../../api/api.ts'

/** 초대할 수 있는 사람. */
export interface Candidate {
  employee_id: number
  name: string
  team: string
  part: string
}

/** 공고의 초대. 관리자에게만 온다. */
export interface Invitation {
  invitation_id: number
  name: string
  team: string
  part: string
}

export interface Candidates {
  /** 가나다순. */
  candidates: Candidate[]
  /** 최근에 초대한 사람의 직원 번호. 모두 candidates에 있다. */
  recent_ids: number[]
}

/** 초대하거나 취소한 뒤의 면접관. 두 목록은 같은 사람을 같은 순서로 담는다. */
export interface InterviewerList {
  interviewers: string[]
  invitations: Invitation[]
}

/** 관리자만 쓸 수 있다. */
export async function createInvitation(postingId: string, participantId: number): Promise<InterviewerList> {
  const data = { posting_id: postingId, participant_id: participantId }
  return (await api.post<InterviewerList>('/admin/invitations', data)).data
}

/** 관리자만 쓸 수 있다. */
export async function getCandidates(postingId: string): Promise<Candidates> {
  return (await api.get<Candidates>('/admin/invitations/candidates', { posting_id: postingId })).data
}

/** 관리자만 쓸 수 있다. */
export async function cancelInvitation(invitationId: number): Promise<InterviewerList> {
  const params = { invitation_id: String(invitationId) }
  return (await api.delete<InterviewerList>('/admin/invitations', params)).data
}

import { api } from '../../api/api.ts'

/** 공고의 초대. 관리자에게만 온다. */
export interface Invitation {
  invitation_id: number
  /** 성명이 비면 빈 문자열. */
  name: string
  /** 계정이 없으면 빈 문자열. */
  email: string
}

/** 초대할 때 추천할 사람. */
export interface Candidate {
  /** 성명이 비면 빈 문자열. */
  name: string
  email: string
}

/** 초대하거나 취소한 뒤의 초대 목록. */
export interface InvitationList {
  invitations: Invitation[]
}

/** 안내를 보고 확인한 일. 활성으로 바꿀 때는 안내에서 받은 계정 번호를 함께 보낸다. */
export type Confirmation =
  | { confirm: 'REGISTER' }
  | { confirm: 'ACTIVATE' | 'ACTIVATE_ONLY'; account_id: number }

export type InviteResult =
  | (InvitationList & { result: 'INVITED' | 'ACTIVATED' | 'ALREADY_INVITED' })
  /** 아래는 아무것도 저장하지 않고 확인을 받는다. */
  | { result: 'NOT_REGISTERED'; is_company_email: boolean }
  | { result: 'BLOCKED' | 'BLOCKED_INVITED'; account_id: number; name: string; email: string }

/** 관리자만 쓸 수 있다. 이미 초대된 사람도 들어 있다. */
export async function getCandidates(): Promise<Candidate[]> {
  return (await api.get<{ candidates: Candidate[] }>('/admin/invitations/candidates')).data.candidates
}

/** 관리자만 쓸 수 있다. */
export async function createInvitation(
  postingId: string,
  email: string,
  confirmation?: Confirmation,
): Promise<InviteResult> {
  const data = { posting_id: postingId, email, ...confirmation }
  return (await api.post<InviteResult>('/admin/invitations', data)).data
}

/** 관리자만 쓸 수 있다. */
export async function cancelInvitation(invitationId: number): Promise<InvitationList> {
  const params = { invitation_id: String(invitationId) }
  return (await api.delete<InvitationList>('/admin/invitations', params)).data
}

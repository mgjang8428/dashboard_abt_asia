import { api } from '../../api/api.ts'
import { isGas, nowText } from './env.ts'

/** 작성자 구분. 팀원이면 이름도 고른다. */
export const writers = ['팀원', 'PM'] as const
export type Writer = (typeof writers)[number]

/** 피드백 상태. 새로 남기면 '접수', 확인하면 '확인'. 서버(feedbackService.ts의 STATUSES)와 맞춘다. */
export const statuses = ['접수', '확인'] as const
export type FeedbackStatus = (typeof statuses)[number]

/** 팀원 이름. 서버(server/src/services/feedbackService.ts의 TEAM_MEMBERS)와 맞춘다. */
export const teamMembers = ['박준현', '장민관', '윤영식', '김지원'] as const
export type TeamMember = (typeof teamMembers)[number]

/** 시트에 저장된 피드백 한 건. 서버(server/src/services/feedbackService.ts)와 모양을 맞춘다. */
export interface Feedback {
  id: string
  createdAt: string
  /** 작성자: PM 또는 팀원 이름. 시트의 작성자 칸에 그대로 들어간다. */
  writer: string
  screen: string
  element: string
  selector: string
  content: string
  status: string
}

export type NewFeedback = Pick<Feedback, 'writer' | 'screen' | 'element' | 'selector' | 'content'>

/** 로컬 개발 서버용 임시 저장소. 새로고침하면 사라진다. */
let localFeedback: Feedback[] = []

export async function listFeedback(): Promise<Feedback[]> {
  if (!isGas()) return [...localFeedback]
  return (await api.get<Feedback[]>('/feedback')).data
}

export async function createFeedback(input: NewFeedback): Promise<Feedback> {
  if (!isGas()) {
    const feedback: Feedback = { ...input, id: crypto.randomUUID(), createdAt: nowText(), status: '접수' }
    localFeedback.push(feedback)
    return feedback
  }
  return (await api.post<Feedback>('/feedback', input)).data
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  if (!isGas()) {
    localFeedback = localFeedback.map((feedback) => (feedback.id === id ? { ...feedback, status } : feedback))
    return
  }
  await api.put('/feedback', { id, status })
}

export async function deleteFeedback(id: string): Promise<void> {
  if (!isGas()) {
    localFeedback = localFeedback.filter((feedback) => feedback.id !== id)
    return
  }
  await api.delete('/feedback', { id })
}

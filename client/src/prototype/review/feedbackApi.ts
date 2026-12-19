import { api } from '../../api/api.ts'
import { isGas, nowText } from './env.ts'

/** 작성자 구분. */
export const writers = ['팀원', 'PM'] as const
export type Writer = (typeof writers)[number]

/** 시트에 저장된 피드백 한 건. 서버(server/src/services/feedbackService.ts)와 모양을 맞춘다. */
export interface Feedback {
  id: string
  createdAt: string
  /** 작성자 구분: 팀원 또는 PM */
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

export async function deleteFeedback(id: string): Promise<void> {
  if (!isGas()) {
    localFeedback = localFeedback.filter((feedback) => feedback.id !== id)
    return
  }
  await api.delete('/feedback', { id })
}

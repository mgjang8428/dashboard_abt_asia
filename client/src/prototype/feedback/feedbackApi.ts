import { api } from '../../api/api.ts'

/** 시트에 저장된 피드백 한 건. 서버(server/src/services/feedbackService.ts)와 모양을 맞춘다. */
export interface Feedback {
  id: string
  createdAt: string
  screen: string
  element: string
  selector: string
  content: string
  status: string
}

export type NewFeedback = Pick<Feedback, 'screen' | 'element' | 'selector' | 'content'>

/** GAS 웹앱 안에서 돌고 있는지. 로컬 개발 서버에서는 시트 대신 메모리에 저장한다. */
export const isGas = () => Boolean(window.google?.script)

/** 로컬 개발 서버용 임시 저장소. 새로고침하면 사라진다. */
let localFeedback: Feedback[] = []

export async function listFeedback(): Promise<Feedback[]> {
  if (!isGas()) return [...localFeedback]
  return (await api.get<Feedback[]>('/feedback')).data
}

export async function createFeedback(input: NewFeedback): Promise<Feedback> {
  if (!isGas()) {
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const feedback: Feedback = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      status: '접수',
    }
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

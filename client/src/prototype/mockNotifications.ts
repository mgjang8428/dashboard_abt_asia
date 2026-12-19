import type { Notification } from '../stores/notificationStore.ts'

/** 시연용 미이행 항목과 상세 문구. */
const items = {
  법정교육: '법정교육을 아직 이수하지 않았습니다.',
  건강검진: '건강검진을 아직 받지 않았습니다.',
  연말정산: '연말정산 서류를 아직 제출하지 않았습니다.',
}

export type MockItem = keyof typeof items
export const mockItems = Object.keys(items) as MockItem[]

/** 2026-12-24 형식. */
function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 시연용 미이행 알림을 만든다. 마감일은 오늘로부터 days일 뒤(음수면 지난 날짜).
 * 남은 일수는 만드는 시점 기준으로 요약 문구에 들어간다.
 */
export function createMockNotification(item: MockItem, days: number): Notification {
  const deadline = new Date()
  deadline.setDate(deadline.getDate() + days)

  const summary =
    days > 0 ? `마감까지 ${days}일 남았습니다.` : days === 0 ? '오늘이 마감일입니다.' : `마감이 ${-days}일 지났습니다.`

  return {
    id: `${Date.now()}-${Math.random()}`,
    title: `${item} 미이행`,
    summary,
    detail: `${items[item]} 마감일(${formatDate(deadline)})까지 완료해 주세요.`,
  }
}

/** 처음 보여줄 알림. */
export const initialNotifications: Notification[] = [
  createMockNotification('법정교육', 5),
  createMockNotification('건강검진', 12),
  createMockNotification('연말정산', 30),
]

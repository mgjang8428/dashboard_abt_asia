import { create } from 'zustand'
import { initialNotifications } from '../prototype/mockNotifications.ts'

/** 알림. 어떤 종류의 알림이든 제목, 요약, 상세 내용으로 보여준다. */
export interface Notification {
  id: string
  /** 예: 법정교육 미이행 */
  title: string
  /** 목록에서 제목 아래에 보이는 한 줄 요약. */
  summary: string
  /** 알림을 누르면 보이는 상세 내용. */
  detail: string
}

interface NotificationState {
  /** 알림 목록. 비어 있으면 헤더에 갯수가 표시되지 않는다. 지금은 시연용 데이터. */
  notifications: Notification[]
  add: (notification: Notification) => void
  remove: (id: string) => void
}

/** 알림 상태를 관리한다. */
export const useNotificationStore = create<NotificationState>()((set) => ({
  notifications: initialNotifications,
  add: (notification) => set((state) => ({ notifications: [...state.notifications, notification] })),
  remove: (id) => set((state) => ({ notifications: state.notifications.filter((n) => n.id !== id) })),
}))

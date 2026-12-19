import { useNotificationStore } from '../../stores/notificationStore.ts'
import { createMockNotification, mockItems } from '../mockNotifications.ts'

/** min 이상 max 이하의 랜덤 정수. */
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

/**
 * 시연 조작: 랜덤 알림 생성. 누를 때마다 항목과 마감일을 랜덤으로 정해 알림을 하나 추가한다.
 * 마감이 지난 경우와 당일도 보여줄 수 있도록 남은 일수는 -3일 ~ 30일에서 고른다.
 */
function NotificationControl() {
  const add = useNotificationStore((state) => state.add)

  const addRandom = () => {
    const item = mockItems[randomInt(0, mockItems.length - 1)]
    add(createMockNotification(item, randomInt(-3, 30)))
  }

  return (
    <div className="flex flex-col gap-2">
      <label>알림</label>
      <button type="button" onClick={addRandom}>
        랜덤 알림 생성
      </button>
    </div>
  )
}

export default NotificationControl

import type { Notification } from '../../../../stores/notificationStore.ts'
import { ChevronIcon, CloseIcon } from './icons.tsx'

interface NotificationItemProps {
  notification: Notification
  expanded: boolean
  onToggle: () => void
  onRemove: () => void
}

/** 알림 목록의 한 줄. 제목과 요약을 보여주고, 누르면 상세 내용이 펼쳐진다. 오른쪽 X로 삭제한다. */
function NotificationItem({ notification, expanded, onToggle, onRemove }: NotificationItemProps) {
  return (
    <li className="flex items-start gap-2 py-3 pr-2 pl-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex-1 rounded-none bg-transparent p-0 text-left font-normal text-gray-700 hover:bg-transparent"
      >
        <p className="flex items-center gap-1 font-medium text-gray-900">
          {notification.title}
          <ChevronIcon expanded={expanded} />
        </p>
        <p className="text-sm text-gray-500">{notification.summary}</p>
        {expanded && <p className="mt-2 rounded-md bg-gray-50 p-3 text-sm text-gray-700">{notification.detail}</p>}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${notification.title} 알림 삭제`}
        className="shrink-0 rounded-full bg-transparent p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900"
      >
        <CloseIcon />
      </button>
    </li>
  )
}

export default NotificationItem

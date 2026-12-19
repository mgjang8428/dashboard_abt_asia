import { useState } from 'react'
import { useNotificationStore } from '../../../../stores/notificationStore.ts'
import NotificationItem from './NotificationItem.tsx'
import { BellIcon, CloseIcon } from './icons.tsx'

/**
 * 헤더의 알림 버튼. 누르면 알림 목록(제목 + 요약)이 열리고,
 * 알림을 누르면 상세 내용이 펼쳐진다. 알림별로 삭제할 수 있다.
 */
function Notifications() {
  const notifications = useNotificationStore((state) => state.notifications)
  const remove = useNotificationStore((state) => state.remove)
  const [open, setOpen] = useState(false)
  /** 상세 내용이 펼쳐진 알림. 한 번에 하나만 펼친다. */
  const [expandedId, setExpandedId] = useState<string | null>(null)

  return (
    <div id="header-notifications" className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`알림 ${notifications.length}개`}
        className="relative rounded-full bg-transparent p-2 text-gray-700 hover:bg-gray-100"
      >
        <BellIcon />
        {notifications.length > 0 && (
          <span className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9E1F24] px-1 text-xs font-semibold text-white">
            {notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div id="header-notifications-panel" className="absolute top-full right-0 z-20 mt-2 w-80 rounded-lg border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-200 py-2 pr-2 pl-4">
            <h5>알림</h5>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="알림 닫기"
              className="rounded-full bg-transparent p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <CloseIcon />
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">알림이 없습니다.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-gray-200 overflow-y-auto">
              {notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  expanded={expandedId === n.id}
                  onToggle={() => setExpandedId(expandedId === n.id ? null : n.id)}
                  onRemove={() => remove(n.id)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default Notifications

import { useState } from 'react'
import RoleControl from './components/RoleControl.tsx'
import NotificationControl from './components/NotificationControl.tsx'
import { CloseIcon, SettingsIcon } from './components/icons.tsx'

/**
 * 시연용 조작 패널. 어떤 화면에서든 오른쪽 하단에 원형 버튼으로 떠 있고,
 * 누르면 조작 기능 패널이 열린다. 실제 서비스 기능이 아니라 프로토타입 시연용이다.
 */
function PrototypeControl() {
  const [open, setOpen] = useState(false)

  return (
    <div className="fixed right-6 bottom-16 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="w-72 rounded-lg border border-gray-200 bg-white p-4 shadow-xl">
          <h5>시연 조작</h5>
          {/* 조작 기능은 여기에 추가한다. */}
          <div className="mt-3 flex flex-col gap-4">
            <RoleControl />
            <NotificationControl />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? '시연 조작 닫기' : '시연 조작 열기'}
        className="flex size-14 items-center justify-center rounded-full p-0 shadow-lg"
      >
        {open ? <CloseIcon /> : <SettingsIcon />}
      </button>
    </div>
  )
}

export default PrototypeControl

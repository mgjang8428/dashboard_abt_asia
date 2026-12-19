import { useState } from 'react'
import RoleControl from './RoleControl.tsx'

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

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

export default PrototypeControl

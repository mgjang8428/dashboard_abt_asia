import { useState } from 'react'
import { ChevronIcon } from './components/icons.tsx'

/**
 * 프로토타입 버전 표시. 어떤 화면에서든 화면 하단 가운데에 고정되어 보인다.
 * 누르면 위쪽에 안내 내용이 펼쳐진다.
 */
function PrototypeBadge() {
  const [open, setOpen] = useState(false)

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {open && (
        <ul className="flex flex-col gap-1 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-gray-800 shadow-lg">
          <li>실제 배포 버전은 변경될 수 있습니다.</li>
          <li>화면의 데이터는 임의로 생성된 데이터입니다.</li>
        </ul>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-gray-900 shadow-lg hover:bg-amber-300"
      >
        프로토타입 버전
        <ChevronIcon expanded={open} />
      </button>
    </div>
  )
}

export default PrototypeBadge

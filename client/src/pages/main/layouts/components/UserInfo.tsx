import { useState } from 'react'
import { useUserStore } from '../../../../stores/userStore.ts'
import { ChevronIcon, CloseIcon } from './icons.tsx'

/** 헤더의 접속한 유저 표시. 누르면 알림 창처럼 아래에 상세 정보 창이 열린다. */
function UserInfo() {
  const name = useUserStore((state) => state.name)
  const koreanName = useUserStore((state) => state.koreanName)
  const email = useUserStore((state) => state.email)
  const corporation = useUserStore((state) => state.corporation)
  const team = useUserStore((state) => state.team)
  const part = useUserStore((state) => state.part)
  const position = useUserStore((state) => state.position)
  const [open, setOpen] = useState(false)

  return (
    <div id="header-user-info" className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-md bg-transparent px-2 py-1 text-left font-normal hover:bg-gray-100"
      >
        <span className="flex flex-col leading-tight">
          <span className="font-medium text-gray-900">{name} 님</span>
          <span className="text-xs text-gray-500">{email}</span>
        </span>
        <ChevronIcon expanded={open} />
      </button>

      {open && (
        <div id="header-user-info-panel" className="absolute top-full right-0 z-20 mt-2 w-72 rounded-lg border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-200 py-2 pr-2 pl-4">
            <h5>내 정보</h5>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="내 정보 닫기"
              className="rounded-full bg-transparent p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <CloseIcon />
            </button>
          </div>
          <dl className="grid grid-cols-[4rem_1fr] gap-x-3 gap-y-2 px-4 py-3 text-sm">
            <dt>이름</dt>
            <dd className="text-gray-700">
              {koreanName} ({name})
            </dd>
            <dt>이메일</dt>
            <dd className="break-all text-gray-700">{email}</dd>
            <dt>법인명</dt>
            <dd className="text-gray-700">{corporation}</dd>
            <dt>팀</dt>
            <dd className="text-gray-700">{team}</dd>
            <dt>파트</dt>
            <dd className="text-gray-700">{part}</dd>
            <dt>직책</dt>
            <dd className="text-gray-700">{position}</dd>
          </dl>
        </div>
      )}
    </div>
  )
}

export default UserInfo

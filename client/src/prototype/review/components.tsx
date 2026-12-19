import type { ReactNode, RefObject } from 'react'
import { CloseIcon } from '../components/icons.tsx'
import { getElementLabel, getSelector } from './elementInfo.ts'

/** 오른쪽 패널 틀. 제목줄(제목, 오른쪽 버튼들, 닫기)과 내용. */
export function SidePanel({
  panelRef,
  title,
  actions,
  onClose,
  children,
}: {
  panelRef: RefObject<HTMLElement | null>
  title: string
  actions?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <aside
      ref={panelRef}
      className="fixed top-0 right-0 bottom-0 z-[60] flex w-80 flex-col border-l border-gray-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 py-2 pr-2 pl-4">
        <h5>{title}</h5>
        <div className="flex items-center gap-1">
          {actions}
          <button
            type="button"
            onClick={onClose}
            aria-label={`${title} 닫기`}
            className="rounded-full bg-transparent p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
      {children}
    </aside>
  )
}

/** 동그란 선택 버튼 묶음. 예: 작성자 [팀원] [PM], 종류 [요청 주신 내용] [반영한 부분] [확인 부탁드릴 점] */
export function PillSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly T[]
  /** 고른 값. 아직 안 골랐으면 null. */
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-gray-500">{label}</span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={value === option}
          className={`rounded-full border px-3 py-0.5 text-xs ${
            value === option ? 'border-[#9E1F24] bg-[#9E1F24] text-white' : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  )
}

/** 대상 요소 칸. 고른 요소가 있으면 이름과 id, 없으면 '요소 선택' 버튼. */
export function TargetField({
  target,
  picking,
  onPick,
  pickingText,
}: {
  target: Element | null
  picking: boolean
  onPick: (picking: boolean) => void
  pickingText: string
}) {
  if (target) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xs bg-gray-50 px-2 py-1.5 text-sm">
        <span className="flex min-w-0 flex-col">
          <span className="truncate" title={getElementLabel(target)}>
            {getElementLabel(target)}
          </span>
          <span className="truncate font-mono text-xs text-gray-500" title={getSelector(target)}>
            {getSelector(target)}
          </span>
        </span>
        <button
          type="button"
          onClick={() => onPick(true)}
          className="shrink-0 border border-gray-300 bg-white px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-50"
        >
          다시 선택
        </button>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => onPick(!picking)}
      className={picking ? 'bg-blue-600 text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}
    >
      {picking ? pickingText : '요소 선택'}
    </button>
  )
}

/** 목록 위 '이 화면의 … N건'과 새로고침 버튼. */
export function ListHeader({ title, loading, onReload }: { title: string; loading: boolean; onReload: () => void }) {
  return (
    <div className="flex items-center justify-between px-4 pt-3 pb-1">
      <span className="text-sm font-medium text-gray-900">{title}</span>
      <button
        type="button"
        onClick={onReload}
        disabled={loading}
        className="bg-transparent px-1 py-0 text-xs text-gray-500 hover:text-gray-900"
      >
        {loading ? '불러오는 중…' : '새로고침'}
      </button>
    </div>
  )
}

/** 목록 항목의 삭제(✕) 버튼. */
export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title="삭제"
      className="shrink-0 rounded-full bg-transparent p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600"
    >
      <CloseIcon />
    </button>
  )
}

import { useId } from 'react'

interface Props {
  label: string
  description: string
  checked: boolean
  /** 누를 수 없게 막는다. */
  blocked: boolean
  onToggle: () => void
}

/** 켜고 끄는 설정 한 줄. */
function SettingSwitch({ label, description, checked, blocked, onToggle }: Props) {
  const labelId = useId()
  const descriptionId = useId()

  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div className="flex flex-col gap-1">
        <span id={labelId} className="font-medium text-gray-900">
          {label}
        </span>
        <span id={descriptionId} className="text-sm text-gray-500">
          {description}
        </span>
      </div>
      {/* disabled를 쓰면 키보드 포커스를 잃으므로 aria-disabled로 막는다 */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        aria-disabled={blocked}
        onClick={blocked ? undefined : onToggle}
        className="group flex shrink-0 items-center gap-2 bg-transparent px-1 text-gray-900 hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <span
          aria-hidden="true"
          className="flex h-6 w-11 items-center rounded-full bg-gray-400 p-0.5 transition-colors group-aria-checked:bg-blue-600"
        >
          <span className="size-5 rounded-full bg-white transition-transform group-aria-checked:translate-x-5" />
        </span>
        <span className="w-5">{checked ? '켬' : '끔'}</span>
      </button>
    </div>
  )
}

export default SettingSwitch

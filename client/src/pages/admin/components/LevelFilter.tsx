import type { LogLevel } from '../../../model/admin/logApi.ts'

/** 레벨 버튼의 색. 고른 버튼은 바탕을 채운다. */
const styles: Record<LogLevel | 'ALL', { style: string; selected: string }> = {
  ALL: { style: 'border-gray-300 text-gray-900', selected: 'bg-gray-900 text-white hover:bg-gray-900' },
  DEBUG: { style: 'border-gray-300 text-gray-600', selected: 'bg-gray-600 text-white hover:bg-gray-600' },
  INFO: { style: 'border-blue-300 text-blue-700', selected: 'bg-blue-700 text-white hover:bg-blue-700' },
  WARN: { style: 'border-yellow-400 text-yellow-800', selected: 'bg-yellow-300 text-yellow-950 hover:bg-yellow-300' },
  ERROR: { style: 'border-red-300 text-red-700', selected: 'bg-red-700 text-white hover:bg-red-700' },
}

interface Props<L extends LogLevel> {
  levels: readonly L[]
  /** 고른 레벨. null이면 전체. */
  selected: L | null
  onSelect: (level: L | null) => void
  disabled?: boolean
  /** 버튼에 함께 보여줄 건수. */
  count?: (level: L | null) => number | null
}

/** 전체와 레벨별로 골라 보는 버튼들. */
function LevelFilter<L extends LogLevel>({ levels, selected, onSelect, disabled, count }: Props<L>) {
  return (
    <div className="flex flex-wrap gap-2">
      {[null, ...levels].map((level) => (
        <button
          key={level ?? 'ALL'}
          type="button"
          onClick={() => onSelect(level)}
          disabled={disabled}
          aria-pressed={selected === level}
          className={`rounded-full border px-4 py-1.5 ${
            selected === level
              ? `border-transparent ${styles[level ?? 'ALL'].selected}`
              : `bg-white hover:bg-gray-50 ${styles[level ?? 'ALL'].style}`
          }`}
        >
          {level ?? '전체'} {count?.(level)}
        </button>
      ))}
    </div>
  )
}

export default LevelFilter

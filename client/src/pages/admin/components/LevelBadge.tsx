import type { LogLevel } from '../../../model/admin/logApi.ts'

const levelStyles: Record<LogLevel, string> = {
  DEBUG: 'bg-gray-100 text-gray-700',
  INFO: 'bg-blue-50 text-blue-700',
  WARN: 'bg-yellow-100 text-yellow-800',
  ERROR: 'bg-red-50 text-red-700',
}

function LevelBadge({ level }: { level: LogLevel }) {
  return (
    <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold ${levelStyles[level]}`}>{level}</span>
  )
}

export default LevelBadge

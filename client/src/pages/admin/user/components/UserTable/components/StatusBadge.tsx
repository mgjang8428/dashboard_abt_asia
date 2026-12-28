import type { AccountStatus } from '../../../../../../model/admin/userApi.ts'

const badges: Record<AccountStatus, { label: string; style: string }> = {
  ACTIVE: { label: '활성', style: 'bg-green-50 text-green-700' },
  BLOCKED: { label: '차단', style: 'bg-red-50 text-red-700' },
}

function StatusBadge({ status }: { status: AccountStatus }) {
  const { label, style } = badges[status]
  return <span className={`inline-block rounded-xs px-1.5 py-0.5 text-xs font-semibold ${style}`}>{label}</span>
}

export default StatusBadge

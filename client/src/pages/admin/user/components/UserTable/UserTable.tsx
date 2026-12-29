import { displayName } from '../../../../../model/displayName.ts'
import type { AccountStatus, Role, User, UserType } from '../../../../../model/admin/userApi.ts'
import StatusBadge from './components/StatusBadge.tsx'
import SyncWarning from './components/SyncWarning.tsx'

interface Props {
  type: UserType
  users: User[]
  roles: Role[]
  savingIds: number[]
  /** 보여줄 사용자가 없을 때의 안내. */
  emptyMessage: string
  onChangeRole: (user: User, roleId: number) => void
  onChangeStatus: (user: User, status: AccountStatus) => void
  /** 수정과 삭제는 임의 사용자 탭에만 있다. */
  onEdit: (user: User) => void
  onDelete: (user: User) => void
}

function UserTable({
  type,
  users,
  roles,
  savingIds,
  emptyMessage,
  onChangeRole,
  onChangeStatus,
  onEdit,
  onDelete,
}: Props) {
  const isEmployee = type === 'EMPLOYEE'
  const columns = [
    '성명',
    ...(isEmployee ? ['사번'] : []),
    '법인명',
    '팀',
    '파트',
    '메일',
    '권한',
    '상태',
    ...(isEmployee ? [] : ['등록일']),
  ]

  return (
    <div data-scroll-box className="overflow-x-auto rounded-xs border border-gray-200 bg-white">
      <table className="whitespace-nowrap">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
            {!isEmployee && (
              <th>
                <span className="sr-only">수정, 삭제</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {users.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (isEmployee ? 0 : 1)} className="py-6 text-center text-gray-500">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            users.map((user) => {
              const saving = savingIds.includes(user.account_id)
              // 자기 자신의 권한과 상태는 바꿀 수 없고, 삭제할 수도 없다
              const locked = user.is_me || saving
              return (
                <tr key={user.account_id}>
                  <td className="font-medium text-gray-900">
                    {displayName(user.name, user.email)}
                    {isEmployee && user.sync_warning && <SyncWarning reason={user.sync_warning} />}
                    {user.is_me && (
                      <span className="ml-1.5 rounded-xs bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-700">
                        나
                      </span>
                    )}
                  </td>
                  {isEmployee && <td>{user.employee_no}</td>}
                  <td>{user.corporation}</td>
                  <td>{user.team}</td>
                  <td>{user.part}</td>
                  <td>{user.email}</td>
                  <td>
                    <select
                      aria-label={`${displayName(user.name, user.email)} 권한`}
                      value={user.role_id}
                      disabled={locked}
                      onChange={(event) => onChangeRole(user, Number(event.target.value))}
                      className="py-1"
                    >
                      {/* 권한이 삭제돼 목록에 없으면 다른 권한으로 보이지 않게 따로 표시한다 */}
                      {!roles.some((role) => role.role_id === user.role_id) && (
                        <option value={user.role_id} disabled>
                          없는 권한
                        </option>
                      )}
                      {roles.map((role) => (
                        <option key={role.role_id} value={role.role_id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <StatusBadge status={user.status} />
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onChangeStatus(user, user.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE')}
                        className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                      >
                        {user.status === 'ACTIVE' ? '차단' : '활성'}
                      </button>
                    </span>
                  </td>
                  {!isEmployee && <td>{user.created_at.slice(0, 10)}</td>}
                  {!isEmployee && (
                    <td>
                      <span className="inline-flex gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => onEdit(user)}
                          className="border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => onDelete(user)}
                          className="border border-gray-300 bg-white px-3 py-1 text-xs text-red-700 hover:bg-red-50"
                        >
                          삭제
                        </button>
                      </span>
                    </td>
                  )}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

export default UserTable

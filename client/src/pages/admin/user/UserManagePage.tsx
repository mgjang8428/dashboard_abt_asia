import type { UserType } from '../../../model/admin/userApi.ts'
import type { UserFilter } from '../../../model/admin/userList.ts'
import { useUserManage, type UserTab } from './hooks/useUserManage.ts'
import ConfirmDialog from '../../../components/ConfirmDialog.tsx'
import DeletedUserList from './components/DeletedUserList.tsx'
import UserFormDialog from './components/UserFormDialog/UserFormDialog.tsx'
import UserTable from './components/UserTable/UserTable.tsx'

const tabs: { type: UserTab; label: string }[] = [
  { type: 'EMPLOYEE', label: '직원' },
  { type: 'CUSTOM', label: '임의 사용자' },
  { type: 'DELETED', label: '삭제된 직원' },
]

const emptyMessages: Record<UserType, string> = {
  EMPLOYEE: '등록된 직원이 없습니다',
  CUSTOM: '등록된 임의 사용자가 없습니다',
}

function UserManagePage() {
  const {
    loadState,
    retry,
    roles,
    tab,
    setTab,
    deleted,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    counts,
    shownUsers,
    savingIds,
    saveError,
    setStatus,
    setRole,
    remove,
    formTarget,
    openForm,
    closeForm,
    applySaved,
    confirmation,
    confirm,
    cancelConfirm,
  } = useUserManage()
  /** 탭에 보여줄 인원. 삭제된 직원은 불러온 뒤에만 있다. */
  const tabCounts = { ...counts, DELETED: deleted.count }

  return (
    <>
      <h3>사용자 관리</h3>

      {loadState === 'loading' && <p className="text-sm text-gray-500">불러오는 중...</p>}

      {loadState === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-700">
            사용자 목록을 불러오지 못했습니다
          </p>
          <button type="button" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {tabs.map(({ type, label }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTab(type)}
                  aria-pressed={tab === type}
                  className={`rounded-full border px-4 py-1.5 ${
                    tab === type
                      ? 'border-gray-900 bg-gray-900 text-white hover:bg-gray-900'
                      : 'border-gray-300 bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {label} {tabCounts[type]}
                </button>
              ))}
            </div>
            {tab !== 'DELETED' && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  aria-label="이름, 메일 검색"
                  placeholder="이름, 메일 검색"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <select
                  aria-label="상태"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as UserFilter['status'])}
                >
                  <option value="ALL">전체</option>
                  <option value="ACTIVE">활성</option>
                  <option value="BLOCKED">차단</option>
                </select>
                {tab === 'CUSTOM' && (
                  <button type="button" onClick={() => openForm(null)}>
                    임의 사용자 등록
                  </button>
                )}
              </div>
            )}
          </div>

          {saveError && (
            <p role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          {tab === 'DELETED' ? (
            <DeletedUserList loadState={deleted.loadState} rows={deleted.rows} onRetry={deleted.load} />
          ) : (
            <UserTable
              type={tab}
              users={shownUsers}
              roles={roles}
              savingIds={savingIds}
              emptyMessage={counts[tab] === 0 ? emptyMessages[tab] : '검색 결과가 없습니다'}
              onChangeRole={setRole}
              onChangeStatus={setStatus}
              onEdit={openForm}
              onDelete={remove}
            />
          )}
        </>
      )}

      {formTarget && (
        <UserFormDialog user={formTarget.user} roles={roles} onSaved={applySaved} onClose={closeForm} />
      )}

      {confirmation && <ConfirmDialog {...confirmation} onConfirm={confirm} onCancel={cancelConfirm} />}
    </>
  )
}

export default UserManagePage

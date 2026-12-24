import type { UserType } from '../model/userApi.ts'
import type { UserFilter } from '../model/userList.ts'
import { useUserManage } from '../viewmodel/useUserManage.ts'
import ConfirmDialog from './ConfirmDialog.tsx'
import UserFormDialog from './UserFormDialog.tsx'
import UserTable from './UserTable.tsx'

const tabs: { type: UserType; label: string; emptyMessage: string }[] = [
  { type: 'EMPLOYEE', label: '직원', emptyMessage: '등록된 직원이 없습니다' },
  { type: 'CUSTOM', label: '임의 사용자', emptyMessage: '등록된 임의 사용자가 없습니다' },
]

function UserManagePage() {
  const {
    loadState,
    retry,
    roles,
    tab,
    setTab,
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

  return (
    <main className="flex flex-col gap-4 p-6">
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
                  {label} {counts[type]}
                </button>
              ))}
            </div>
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
          </div>

          {saveError && (
            <p role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          <UserTable
            type={tab}
            users={shownUsers}
            roles={roles}
            savingIds={savingIds}
            emptyMessage={counts[tab] === 0 ? tabs.find(({ type }) => type === tab)!.emptyMessage : '검색 결과가 없습니다'}
            onChangeRole={setRole}
            onChangeStatus={setStatus}
            onEdit={openForm}
            onDelete={remove}
          />
        </>
      )}

      {formTarget && (
        <UserFormDialog user={formTarget.user} roles={roles} onSaved={applySaved} onClose={closeForm} />
      )}

      {confirmation && <ConfirmDialog {...confirmation} onConfirm={confirm} onCancel={cancelConfirm} />}
    </main>
  )
}

export default UserManagePage

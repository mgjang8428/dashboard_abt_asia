import { useEffect, useRef, type FormEvent } from 'react'
import type { Role, User } from '../../../../../model/admin/userApi.ts'
import { useUserForm } from './hooks/useUserForm.ts'
import ConfirmDialog from '../../../../../components/ConfirmDialog.tsx'

interface Props {
  /** 수정할 사용자. 등록이면 null. */
  user: User | null
  roles: Role[]
  onSaved: (saved: User) => void
  onClose: () => void
}

const textFields = [
  { field: 'corporation', label: '법인명' },
  { field: 'team', label: '팀' },
  { field: 'part', label: '파트' },
] as const

/** 임의 사용자 등록·수정 창. 그리면 바로 열린다. */
function UserFormDialog({ user, roles, onSaved, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const { form, change, saving, isSaving, error, submit, adminConfirmMessage, confirmAdmin, cancelAdmin } =
    useUserForm({ user, roles, onSaved, close: () => ref.current?.close() })
  const emailLocked = user?.has_logged_in ?? false

  useEffect(() => {
    if (!ref.current?.open) {
      ref.current?.showModal()
    }
  }, [])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit()
  }

  return (
    <>
      <dialog
        ref={ref}
        // 저장 중에는 Esc로 닫지 않는다. Esc를 거듭 누르면 브라우저가 막기를 무시하고 닫으므로 다시 연다
        onCancel={(event) => isSaving() && event.preventDefault()}
        onClose={() => (isSaving() ? ref.current?.showModal() : onClose())}
        className="w-full max-w-md"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <h4>{user ? '임의 사용자 수정' : '임의 사용자 등록'}</h4>
          {!user && <p className="text-sm text-gray-500">사번 없이 만들며, 등록하면 바로 로그인할 수 있습니다.</p>}

          <label className="flex flex-col gap-1">
            성명
            <input required value={form.name} onChange={(event) => change('name', event.target.value)} />
          </label>
          <div className="flex flex-col gap-1">
            <label className="flex flex-col gap-1">
              메일
              <input
                type="email"
                required
                disabled={emailLocked}
                aria-describedby={emailLocked ? 'user-form-email-locked' : undefined}
                value={form.email}
                onChange={(event) => change('email', event.target.value)}
              />
            </label>
            {emailLocked && (
              <small id="user-form-email-locked">
                로그인한 뒤에는 메일을 바꿀 수 없습니다. 삭제하고 새로 등록해 주세요
              </small>
            )}
          </div>
          {!user && (
            <label className="flex flex-col gap-1">
              권한
              <select
                required
                value={form.role_id ?? ''}
                onChange={(event) => change('role_id', Number(event.target.value))}
              >
                <option value="" disabled>
                  권한 선택
                </option>
                {roles.map((role) => (
                  <option key={role.role_id} value={role.role_id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {textFields.map(({ field, label }) => (
            <label key={field} className="flex flex-col gap-1">
              {label} (선택)
              <input value={form[field]} onChange={(event) => change(field, event.target.value)} />
            </label>
          ))}

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => ref.current?.close()}
              className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            >
              취소
            </button>
            <button type="submit" disabled={saving}>
              {user ? '저장' : '등록'}
            </button>
          </div>
        </form>
      </dialog>

      {/* 입력 창 안에 넣으면 확인 창의 close가 입력 창에도 전해지므로 밖에 둔다 */}
      {adminConfirmMessage && (
        <ConfirmDialog
          title="관리자 권한 주기"
          message={adminConfirmMessage}
          confirmLabel="권한 주기"
          onConfirm={confirmAdmin}
          onCancel={cancelAdmin}
        />
      )}
    </>
  )
}

export default UserFormDialog

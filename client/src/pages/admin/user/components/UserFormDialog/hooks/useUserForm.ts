import { useRef, useState } from 'react'
import { createUser, updateUser, type Role, type User } from '../../../../../../model/admin/userApi.ts'
import { emptyUserForm, toNewUser, toUserForm, toUserUpdate, type UserForm } from '../../../../../../model/admin/userForm.ts'
import { ADMIN_ROLE_ID } from '../../../../../../model/admin/userList.ts'
import { toErrorMessage } from '../../../../../../model/errorMessage.ts'

interface Options {
  /** 수정할 사용자. 등록이면 null. */
  user: User | null
  roles: Role[]
  onSaved: (saved: User) => void
  /** 저장에 성공하면 창을 닫는다. */
  close: () => void
}

/** 등록·수정 창의 상태와 동작. */
export function useUserForm({ user, roles, onSaved, close }: Options) {
  const [form, setForm] = useState<UserForm>(() => (user ? toUserForm(user) : emptyUserForm(roles)))
  const [saving, setSaving] = useState(false)
  /** 화면이 다시 그려지기 전에도 저장 중인지 알 수 있게 따로 둔다. */
  const savingRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  /** 관리자 권한으로 등록하기 전에 확인받는 중이면 그 안내. */
  const [adminConfirmMessage, setAdminConfirmMessage] = useState<string | null>(null)

  function change<K extends keyof UserForm>(field: K, value: UserForm[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  /** 한 번에 하나만 보낸다. 실패하면 입력한 값은 두고 서버의 안내를 보여준다. */
  async function send(request: () => Promise<User>) {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setError(null)
    try {
      const saved = await request()
      savingRef.current = false
      onSaved(saved)
      close()
    } catch (cause) {
      console.error(cause)
      savingRef.current = false
      setSaving(false)
      setError(toErrorMessage(cause))
    }
  }

  /** 관리자 권한으로 등록할 때는 한 번 더 확인한다. */
  function submit() {
    if (user) {
      const update = toUserUpdate(form, user)
      if (typeof update === 'string') return setError(update)
      return void send(() => updateUser(update))
    }
    const newUser = toNewUser(form)
    if (typeof newUser === 'string') return setError(newUser)
    if (newUser.role_id === ADMIN_ROLE_ID) {
      return setAdminConfirmMessage(`${newUser.name}(${newUser.email}) 사용자에게 관리자 권한을 줄까요?`)
    }
    void send(() => createUser(newUser))
  }

  function confirmAdmin() {
    setAdminConfirmMessage(null)
    const newUser = toNewUser(form)
    if (typeof newUser !== 'string') {
      void send(() => createUser(newUser))
    }
  }

  return {
    form,
    change,
    saving,
    isSaving: () => savingRef.current,
    error,
    submit,
    adminConfirmMessage,
    confirmAdmin,
    cancelAdmin: () => setAdminConfirmMessage(null),
  }
}

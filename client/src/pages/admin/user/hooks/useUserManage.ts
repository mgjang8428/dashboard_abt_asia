import { useEffect, useState } from 'react'
import { changeRole, changeStatus, deleteUser, getUsers, type AccountStatus, type Role, type User, type UserType } from '../../../../model/admin/userApi.ts'
import {
  ADMIN_ROLE_ID,
  addUser,
  countUsers,
  filterUsers,
  removeUser,
  replaceUser,
  type UserFilter,
} from '../../../../model/admin/userList.ts'
import { displayName, nameWithEmail } from '../../../../model/displayName.ts'
import { toErrorMessage } from '../../../../model/errorMessage.ts'
import { useDeletedUsers } from './useDeletedUsers.ts'
import type { Confirmation } from '../../hooks/confirmation.ts'

/** 사용자 관리의 탭. DELETED는 삭제된 직원이다. */
export type UserTab = UserType | 'DELETED'

/** 표의 한 줄. displayName은 성명 자리에 보여줄 값이다. */
export function toUserRow(user: User) {
  return { ...user, displayName: displayName(user.name, user.email) }
}

export type UserRow = ReturnType<typeof toUserRow>

/** 사용자 관리 화면의 상태와 동작. */
export function useUserManage() {
  const [loadState, setLoadState] = useState<'loading' | 'error' | 'ready'>('loading')
  /** 다시 시도할 때마다 늘려 목록을 다시 받는다. */
  const [attempt, setAttempt] = useState(0)
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [tab, setTab] = useState<UserTab>('EMPLOYEE')
  const deleted = useDeletedUsers()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<UserFilter['status']>('ALL')
  /** 저장 중인 행의 계정 번호. */
  const [savingIds, setSavingIds] = useState<number[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  /** 열려 있는 입력 창. user가 null이면 등록, 아니면 그 사용자의 수정이다. */
  const [formTarget, setFormTarget] = useState<{ user: User | null } | null>(null)

  useEffect(() => {
    let ignored = false
    getUsers().then(
      (list) => {
        if (ignored) return
        setUsers(list.users)
        setRoles(list.roles)
        setLoadState('ready')
      },
      (error) => {
        if (ignored) return
        console.error(error)
        setLoadState('error')
      },
    )
    return () => {
      ignored = true
    }
  }, [attempt])

  function retry() {
    setLoadState('loading')
    setAttempt((value) => value + 1)
  }

  /** 삭제된 직원 탭은 열 때마다 새로 불러온다. */
  function selectTab(next: UserTab) {
    if (next === 'DELETED' && tab !== 'DELETED') deleted.load()
    setTab(next)
  }

  /** 성공하면 그 사용자만 목록에 반영하고, 실패하면 목록은 두고 서버의 안내를 보여준다. */
  async function save<T>(user: User, request: () => Promise<T>, apply: (users: User[], result: T) => User[]) {
    setSaveError(null)
    setSavingIds((ids) => [...ids, user.account_id])
    try {
      const result = await request()
      setUsers((current) => apply(current, result))
    } catch (error) {
      console.error(error)
      setSaveError(`${displayName(user.name, user.email)}: ${toErrorMessage(error)}`)
    } finally {
      setSavingIds((ids) => ids.filter((id) => id !== user.account_id))
    }
  }

  /** 차단은 한 번 더 확인한다. */
  function setStatus(user: User, status: AccountStatus) {
    const run = () => void save(user, () => changeStatus(user.account_id, status), replaceUser)
    if (status !== 'BLOCKED') {
      return run()
    }
    setConfirmation({
      title: '차단하기',
      message: `${nameWithEmail(user.name, user.email)} 사용자를 차단할까요?`,
      confirmLabel: '차단하기',
      run,
    })
  }

  /** 관리자 권한을 줄 때는 한 번 더 확인한다. */
  function setRole(user: User, roleId: number) {
    const run = () => void save(user, () => changeRole(user.account_id, roleId), replaceUser)
    if (roleId !== ADMIN_ROLE_ID) {
      return run()
    }
    setConfirmation({
      title: '관리자 권한 주기',
      message: `${nameWithEmail(user.name, user.email)} 사용자에게 관리자 권한을 줄까요?`,
      confirmLabel: '권한 주기',
      run,
    })
  }

  /** 삭제는 한 번 더 확인한다. */
  function remove(user: User) {
    setConfirmation({
      title: '삭제하기',
      message: `${nameWithEmail(user.name, user.email)} 사용자를 삭제할까요?`,
      confirmLabel: '삭제하기',
      run: () =>
        void save(
          user,
          () => deleteUser(user.account_id),
          (current) => removeUser(current, user.account_id),
        ),
    })
  }

  function openForm(user: User | null) {
    setSaveError(null)
    setFormTarget({ user })
  }

  /** 입력 창에서 저장한 사용자를 목록에 반영한다. */
  function applySaved(saved: User) {
    if (formTarget?.user) {
      setUsers((current) => replaceUser(current, saved))
      return
    }
    setUsers((current) => addUser(current, saved))
    // 검색어나 상태 거르기 때문에 등록한 사람이 안 보이지 않게 한다
    setSearch('')
    setStatusFilter('ALL')
  }

  function confirm() {
    confirmation?.run()
    setConfirmation(null)
  }

  return {
    loadState,
    retry,
    roles,
    tab,
    setTab: selectTab,
    deleted,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    counts: { EMPLOYEE: countUsers(users, 'EMPLOYEE'), CUSTOM: countUsers(users, 'CUSTOM') },
    shownUsers: tab === 'DELETED' ? [] : filterUsers(users, { type: tab, search, status: statusFilter }).map(toUserRow),
    savingIds,
    saveError,
    setStatus,
    setRole,
    remove,
    formTarget,
    openForm,
    closeForm: () => setFormTarget(null),
    applySaved,
    confirmation,
    confirm,
    cancelConfirm: () => setConfirmation(null),
  }
}

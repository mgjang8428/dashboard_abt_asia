import { useEffect, useState } from 'react'
import { ApiError } from '../../api/apiError.ts'
import { changeRole, changeStatus, getUsers, type AccountStatus, type Role, type User, type UserType } from '../model/userApi.ts'
import { ADMIN_ROLE_ID, countUsers, filterUsers, replaceUser, type UserFilter } from '../model/userList.ts'

/** 한 번 더 확인받을 동작. */
export interface Confirmation {
  title: string
  message: string
  confirmLabel: string
  run: () => void
}

/** 사용자 관리 화면의 상태와 동작. */
export function useUserManage() {
  const [loadState, setLoadState] = useState<'loading' | 'error' | 'ready'>('loading')
  /** 다시 시도할 때마다 늘려 목록을 다시 받는다. */
  const [attempt, setAttempt] = useState(0)
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [tab, setTab] = useState<UserType>('EMPLOYEE')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<UserFilter['status']>('ALL')
  /** 저장 중인 행의 계정 번호. */
  const [savingIds, setSavingIds] = useState<number[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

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

  /** 성공하면 응답으로 온 사용자만 바꿔 넣고, 실패하면 값은 두고 서버의 안내를 보여준다. */
  async function save(user: User, request: () => Promise<User>) {
    setSaveError(null)
    setSavingIds((ids) => [...ids, user.account_id])
    try {
      const changed = await request()
      setUsers((current) => replaceUser(current, changed))
    } catch (error) {
      console.error(error)
      const message = error instanceof ApiError ? error.message : '저장하지 못했습니다. 다시 시도해 주세요'
      setSaveError(`${user.name}: ${message}`)
    } finally {
      setSavingIds((ids) => ids.filter((id) => id !== user.account_id))
    }
  }

  /** 차단은 한 번 더 확인한다. */
  function setStatus(user: User, status: AccountStatus) {
    const run = () => void save(user, () => changeStatus(user.account_id, status))
    if (status !== 'BLOCKED') {
      return run()
    }
    setConfirmation({
      title: '차단하기',
      message: `${user.name}(${user.email}) 사용자를 차단할까요?`,
      confirmLabel: '차단하기',
      run,
    })
  }

  /** 관리자 권한을 줄 때는 한 번 더 확인한다. */
  function setRole(user: User, roleId: number) {
    const run = () => void save(user, () => changeRole(user.account_id, roleId))
    if (roleId !== ADMIN_ROLE_ID) {
      return run()
    }
    setConfirmation({
      title: '관리자 권한 주기',
      message: `${user.name}(${user.email}) 사용자에게 관리자 권한을 줄까요?`,
      confirmLabel: '권한 주기',
      run,
    })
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
    setTab,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    counts: { EMPLOYEE: countUsers(users, 'EMPLOYEE'), CUSTOM: countUsers(users, 'CUSTOM') },
    shownUsers: filterUsers(users, { type: tab, search, status: statusFilter }),
    savingIds,
    saveError,
    setStatus,
    setRole,
    confirmation,
    confirm,
    cancelConfirm: () => setConfirmation(null),
  }
}

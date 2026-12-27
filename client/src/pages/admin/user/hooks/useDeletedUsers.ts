import { useState } from 'react'
import { useStore } from 'zustand'
import { formatSyncTime } from '../../../../model/admin/syncList.ts'
import type { DeletedUser } from '../../../../model/admin/userApi.ts'
import { createDeletedUsersStore } from '../../../../store/admin/deletedUsersStore.ts'

/** 삭제된 직원 목록의 한 줄. */
export function toDeletedRow({ employee_id, employee_no, name, corporation, team, deleted_at }: DeletedUser) {
  return {
    employeeId: employee_id,
    employeeNo: employee_no,
    name,
    corporation,
    team,
    deletedAt: formatSyncTime(deleted_at),
  }
}

export type DeletedRow = ReturnType<typeof toDeletedRow>

/** 삭제된 직원 탭의 상태와 동작. 불러오는 때는 부르는 쪽이 정한다. */
export function useDeletedUsers() {
  const [store] = useState(createDeletedUsersStore)
  const loadState = useStore(store, (s) => s.loadState)
  const users = useStore(store, (s) => s.users)

  return {
    loadState,
    rows: users.map(toDeletedRow),
    /** 불러오기 전에는 인원을 알 수 없어 null. */
    count: loadState === 'ready' ? users.length : null,
    load: () => void store.getState().load(),
  }
}

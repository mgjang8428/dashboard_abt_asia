import { createStore } from 'zustand/vanilla'
import { getDeletedUsers, type DeletedUser } from '../../model/admin/userApi.ts'

export interface DeletedUsersState {
  loadState: 'loading' | 'error' | 'ready'
  users: DeletedUser[]
  load: () => Promise<void>
}

/** 삭제된 직원 목록의 상태. 화면마다 하나씩 만든다. */
export function createDeletedUsersStore() {
  // 늦게 온 이전 응답을 버리려고 요청마다 번호를 매긴다
  let latest = 0

  return createStore<DeletedUsersState>()((set) => ({
    loadState: 'loading',
    users: [],

    async load() {
      const request = ++latest
      set({ loadState: 'loading', users: [] })
      try {
        const users = await getDeletedUsers()
        if (request !== latest) return
        set({ loadState: 'ready', users })
      } catch (error) {
        if (request !== latest) return
        console.error(error)
        set({ loadState: 'error' })
      }
    },
  }))
}

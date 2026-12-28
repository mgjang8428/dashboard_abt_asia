import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { searchCandidates, teamText } from '../../../../../../model/recruit/invitation.ts'
import { createInviteStore } from '../../../../../../store/recruit/inviteStore.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'

/** 면접관 초대 창의 상태와 동작. */
export function useInvite(postingId: string) {
  const [store] = useState(() =>
    createInviteStore({
      postingId,
      save: (employeeId) => useRecruitStore.getState().inviteInterviewer(postingId, employeeId),
    }),
  )
  const saving = useRecruitStore((s) => s.savingInvitation)
  const loadState = useStore(store, (s) => s.loadState)
  const error = useStore(store, (s) => s.error)
  const data = useStore(store, (s) => s.data)
  const query = useStore(store, (s) => s.query)
  const highlight = useStore(store, (s) => s.highlight)

  useEffect(() => {
    void store.getState().open()
    return () => store.getState().close()
  }, [store])

  const { kind, people, more } = searchCandidates(data, query)

  return {
    loadState,
    error,
    saving,
    query,
    highlight,
    options: people.map((person) => ({ id: person.employee_id, name: person.name, team: teamText(person) })),
    /** 검색어가 없을 때 최근 초대가 있으면 제목을 보여준다. */
    showRecentTitle: kind === 'recent' && people.length > 0,
    noResult: loadState === 'ready' && kind === 'search' && people.length === 0,
    more,
    search: (value: string) => store.getState().search(value),
    pressKey: (key: string, isComposing: boolean) => void store.getState().pressKey(key, isComposing),
    invite: (employeeId: number) => void store.getState().invite(employeeId),
  }
}

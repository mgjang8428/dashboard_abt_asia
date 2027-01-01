import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { toErrorMessage } from '../../../../../../model/errorMessage.ts'
import { applyMoves } from '../../../../../../model/recruit/board.ts'
import { findPastApplicants } from '../../../../../../model/recruit/pastApplicant.ts'
import { hasSkill, matchesSkills, rankSkills, searchSkills, toggleSkill } from '../../../../../../model/recruit/skill.ts'
import { selectHasAllBoards } from '../../../../../../store/recruit/boardActions.ts'
import { reason } from '../../../../../../store/recruit/errorReason.ts'
import { useRecruitStore } from '../../../../../../store/recruit/recruitStore.ts'
import { rejectedText } from '../../../../hooks/boardDisplay.ts'

interface State {
  /** 고른 스킬. */
  selected: string[]
  /** 스킬 칸에 적은 글자. 스킬 버튼만 거른다. */
  query: string
  /** 모든 보드를 받는 상태. */
  load: { state: 'loading' | 'done' } | { state: 'error'; message: string }
  /** 마지막으로 추가하지 못한 사람과 이유. */
  failure: { applicantId: number; message: string } | null
  /** 추가한 카드를 삭제하는 중. */
  canceling: boolean
  toggle: (skill: string) => void
  search: (query: string) => void
  loadBoards: () => Promise<void>
  add: (applicantId: number) => Promise<void>
  /** 추가한 카드를 삭제한다. 삭제하지 못한 이유는 remove가 남긴다. */
  cancel: (cardId: number) => Promise<void>
}

export function createFindStore(
  loadAll: () => Promise<void>,
  add: (applicantId: number) => Promise<void>,
  remove: (cardId: number) => Promise<void>,
) {
  let loading = false

  return createStore<State>()((set, get) => ({
    selected: [],
    query: '',
    load: { state: 'loading' },
    failure: null,
    canceling: false,
    toggle: (skill) => set({ selected: toggleSkill(get().selected, skill) }),
    search: (query) => set({ query }),
    async loadBoards() {
      if (loading) return
      loading = true
      set({ load: { state: 'loading' } })
      try {
        await loadAll()
        set({ load: { state: 'done' } })
      } catch (error) {
        console.error(error)
        set({ load: { state: 'error', message: reason(error, '지원자를 불러오지 못했습니다') } })
      } finally {
        loading = false
      }
    },
    async add(applicantId) {
      set({ failure: null })
      try {
        await add(applicantId)
      } catch (error) {
        console.error(error)
        set({ failure: { applicantId, message: toErrorMessage(error) } })
      }
    },
    async cancel(cardId) {
      if (get().canceling) return
      set({ failure: null, canceling: true })
      try {
        await remove(cardId)
      } finally {
        set({ canceling: false })
      }
    },
  }))
}

/** 지난 지원자 찾기의 상태와 동작. 이미 받은 보드에서 거르므로 스킬을 골라도 서버를 부르지 않는다. */
export function useFindApplicants(postingId: string) {
  const [store] = useState(() =>
    createFindStore(
      () => useRecruitStore.getState().loadAllBoards(),
      (applicantId) => useRecruitStore.getState().recommendApplicant(applicantId, postingId),
      (cardId) => useRecruitStore.getState().removeApplicant(cardId),
    ),
  )
  const selected = useStore(store, (s) => s.selected)
  const query = useStore(store, (s) => s.query)
  const load = useStore(store, (s) => s.load)
  const failure = useStore(store, (s) => s.failure)
  const canceling = useStore(store, (s) => s.canceling)
  const postings = useRecruitStore((s) => s.postings)
  const boards = useRecruitStore((s) => s.boards)
  const recommending = useRecruitStore((s) => s.recommending)
  const pendingMoves = useRecruitStore((s) => s.pendingMoves)
  const savingIds = useRecruitStore((s) => s.savingIds)
  const deleteErrors = useRecruitStore((s) => s.deleteErrors)
  const complete = useRecruitStore(selectHasAllBoards)

  useEffect(() => {
    if (!complete) void store.getState().loadBoards()
  }, [complete, store])

  // 옮기는 중인 카드는 옮긴 단계로 본다
  const viewable = postings.flatMap((posting) => {
    const board = posting.can_view_applicants ? boards[posting.posting_id] : undefined
    if (!board) return []
    return posting.posting_id === postingId
      ? [{ ...board, applicants: applyMoves(board.applicants, pendingMoves) }]
      : [board]
  })
  const past = findPastApplicants(viewable, postingId)
  const known = rankSkills(past.map(({ applicant }) => applicant.skills ?? []))
  // 골라 둔 스킬이 목록에서 사라지면 고른 것에서도 뺀다
  const picked = selected.filter((skill) => hasSkill(known, skill))
  const toChip = (name: string) => ({ name, picked: hasSkill(picked, name) })

  const people = past
    .filter(({ applicant }) => matchesSkills(applicant.skills ?? [], picked))
    .map(({ applicant, posting, added }) => {
      const cancelable = added?.stage === 'DOCUMENT'
      return {
        applicant_id: applicant.applicant_id,
        name: applicant.name,
        summary: `${posting.title} · ${rejectedText(applicant)}`,
        skills: (applicant.skills ?? []).map(toChip),
        /** 이 공고에 추가한 카드. 없으면 null. */
        added: added && {
          applicant_id: added.applicant_id,
          cancelable,
          saving: added.applicant_id in pendingMoves || savingIds.includes(added.applicant_id),
        },
        error:
          (failure?.applicantId === applicant.applicant_id ? failure.message : null) ??
          (added && cancelable ? (deleteErrors[added.applicant_id] ?? null) : null),
      }
    })

  return {
    query,
    skills: searchSkills(known, query, picked).map(toChip),
    /** 일부 공고만으로 찾은 결과를 전체처럼 보여주지 않는다. 삭제된 공고는 다시 받아도 보드가 없다. */
    state: complete ? ('done' as const) : load.state,
    loadError: load.state === 'error' ? load.message : null,
    people,
    emptyText: picked.length > 0 ? '맞는 사람이 없어요. 스킬을 줄여 보세요' : '지난 지원자가 없어요',
    /** 추가하거나 취소하는 중. */
    busy: recommending || canceling,
    search: (text: string) => store.getState().search(text),
    toggle: (skill: string) => store.getState().toggle(skill),
    retry: () => void store.getState().loadBoards(),
    add: (applicantId: number) => void store.getState().add(applicantId),
    cancel: (cardId: number) => void store.getState().cancel(cardId),
  }
}
